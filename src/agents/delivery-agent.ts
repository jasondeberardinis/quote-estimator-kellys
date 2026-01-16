/**
 * Delivery Agent
 * Creates Airtable record, generates PDF, sends email to customer
 */

import { v4 as uuidv4 } from 'uuid';
import {
  Quote,
  IntakeResult,
  CalculationResult,
  ProposalResult,
  DeliveryResult,
  BrandingConfig,
  VisualizationResult,
} from '../types';
import { getLogger, Logger } from '../utils/logger';
import { AirtableClient } from '../integrations/airtable';
import { generateQuotePDF } from '../integrations/pdf';
import { sendQuoteEmail } from '../integrations/email';

interface DeliveryAgentConfig {
  branding: BrandingConfig;
  clientId: string;
  airtableClient?: AirtableClient;
  skipEmail?: boolean;
  skipPdf?: boolean;
}

export class DeliveryAgent {
  private logger: Logger;
  private branding: BrandingConfig;
  private clientId: string;
  private airtableClient: AirtableClient;
  private skipEmail: boolean;
  private skipPdf: boolean;

  constructor(config: DeliveryAgentConfig) {
    this.logger = getLogger().child({ agent: 'DeliveryAgent' });
    this.branding = config.branding;
    this.clientId = config.clientId;
    this.airtableClient = config.airtableClient || new AirtableClient();
    this.skipEmail = config.skipEmail ?? false;
    this.skipPdf = config.skipPdf ?? false;
  }

  /**
   * Execute the delivery pipeline
   */
  async process(
    intake: IntakeResult,
    calculation: CalculationResult,
    proposal: ProposalResult,
    visualization?: VisualizationResult
  ): Promise<DeliveryResult> {
    this.logger.info('Starting delivery pipeline', {
      customerEmail: intake.customer.email,
      total: calculation.total,
      hasVisualization: !!visualization,
    });

    const quoteId = uuidv4();
    const errors: string[] = [];
    let airtableRecordId = '';
    let pdfUrl: string | undefined;
    let emailSent = false;
    let emailId: string | undefined;
    let sentAt: string | undefined;
    const visualizationIncluded = !!visualization;

    // Build the quote object
    const quote: Quote = this.buildQuote(quoteId, intake, calculation, proposal);

    // Step 1: Create Airtable record
    try {
      airtableRecordId = await this.airtableClient.createQuote(quote);
      this.logger.info('Airtable record created', { airtableRecordId });
    } catch (error) {
      const errorMsg = `Airtable error: ${(error as Error).message}`;
      this.logger.error(errorMsg);
      errors.push(errorMsg);
    }

    // Step 2: Generate PDF (with optional visualization)
    let pdfBuffer: Buffer | undefined;
    if (!this.skipPdf) {
      try {
        pdfBuffer = await generateQuotePDF(quote, this.branding, visualization?.imageBuffer);
        this.logger.info('PDF generated', { size: pdfBuffer.length, hasVisualization: visualizationIncluded });

        // Upload PDF and get URL (using Airtable attachment or external storage)
        if (airtableRecordId) {
          pdfUrl = await this.airtableClient.uploadAttachment(
            airtableRecordId,
            pdfBuffer,
            `quote-${quoteId}.pdf`
          );
          this.logger.info('PDF uploaded', { pdfUrl });
        }
      } catch (error) {
        const errorMsg = `PDF error: ${(error as Error).message}`;
        this.logger.error(errorMsg);
        errors.push(errorMsg);
      }
    }

    // Step 3: Send email (with optional visualization)
    if (!this.skipEmail) {
      try {
        const emailResult = await sendQuoteEmail({
          to: intake.customer.email,
          customerName: intake.customer.name,
          quote,
          branding: this.branding,
          pdfBuffer,
          visualizationBuffer: visualization?.imageBuffer,
          visualizationMimeType: visualization?.mimeType,
        });

        emailSent = true;
        emailId = emailResult.id;
        sentAt = new Date().toISOString();
        this.logger.info('Email sent', { emailId, hasVisualization: visualizationIncluded });

        // Update Airtable with sent status
        if (airtableRecordId) {
          await this.airtableClient.updateQuote(airtableRecordId, {
            status: 'sent',
            sentAt,
            pdfUrl,
          });
        }
      } catch (error) {
        const errorMsg = `Email error: ${(error as Error).message}`;
        this.logger.error(errorMsg);
        errors.push(errorMsg);
      }
    }

    const result: DeliveryResult = {
      quoteId,
      airtableRecordId,
      pdfUrl,
      emailSent,
      emailId,
      sentAt,
      errors: errors.length > 0 ? errors : undefined,
      visualizationIncluded,
    };

    this.logger.info('Delivery pipeline complete', {
      quoteId,
      emailSent,
      visualizationIncluded,
      hasErrors: errors.length > 0,
    });

    return result;
  }

  /**
   * Build complete Quote object
   */
  private buildQuote(
    quoteId: string,
    intake: IntakeResult,
    calculation: CalculationResult,
    proposal: ProposalResult
  ): Quote {
    const now = new Date();
    const validUntil = new Date(now);
    validUntil.setDate(validUntil.getDate() + 30);

    return {
      id: quoteId,
      clientId: this.clientId,
      customer: intake.customer,
      lineItems: calculation.lineItems,
      subtotal: calculation.subtotal,
      taxRate: calculation.taxRate,
      taxAmount: calculation.taxAmount,
      total: calculation.total,
      proposalContent: proposal.proposalContent,
      status: 'draft',
      validUntil: validUntil.toISOString(),
      createdAt: now.toISOString(),
    };
  }

  /**
   * Update branding config
   */
  setBranding(branding: BrandingConfig): void {
    this.branding = branding;
  }

  /**
   * Get the Airtable client (for testing)
   */
  getAirtableClient(): AirtableClient {
    return this.airtableClient;
  }
}

/**
 * Create a DeliveryAgent instance
 */
export function createDeliveryAgent(config: DeliveryAgentConfig): DeliveryAgent {
  return new DeliveryAgent(config);
}
