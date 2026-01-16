/**
 * Airtable Integration
 * Handles CRUD operations for quotes in Airtable
 */

import Airtable from 'airtable';
import { Quote } from '../types';
import { getLogger, Logger } from '../utils/logger';

interface AirtableConfig {
  apiKey?: string;
  baseId?: string;
  tableName?: string;
}

interface QuoteRecord {
  id: string;
  fields: {
    QuoteID: string;
    ClientID: string;
    CustomerName: string;
    CustomerEmail: string;
    CustomerPhone: string;
    CustomerAddress: string;
    ServiceType?: string;
    Subtotal: number;
    TaxAmount: number;
    Total: number;
    Status: string;
    ValidUntil: string;
    CreatedAt: string;
    SentAt?: string;
    PDFUrl?: string;
    ProposalIntro?: string;
    ProposalScope?: string;
    LineItemsJSON?: string;
  };
}

export class AirtableClient {
  private logger: Logger;
  private base: Airtable.Base | null = null;
  private tableName: string;
  private initialized = false;

  constructor(config: AirtableConfig = {}) {
    this.logger = getLogger().child({ integration: 'Airtable' });
    this.tableName = config.tableName || 'Quotes';

    const apiKey = config.apiKey || process.env['AIRTABLE_API_KEY'];
    const baseId = config.baseId || process.env['AIRTABLE_BASE_ID'];

    if (apiKey && baseId) {
      Airtable.configure({ apiKey });
      this.base = Airtable.base(baseId);
      this.initialized = true;
      this.logger.debug('Airtable client initialized');
    } else {
      this.logger.warn('Airtable not configured - operations will be mocked');
    }
  }

  /**
   * Create a new quote record
   */
  async createQuote(quote: Quote): Promise<string> {
    if (!this.initialized || !this.base) {
      this.logger.warn('Airtable not initialized, returning mock record ID');
      return `mock-${quote.id}`;
    }

    try {
      const record = await this.base(this.tableName).create({
        QuoteID: quote.id,
        ClientID: quote.clientId,
        CustomerName: quote.customer.name,
        CustomerEmail: quote.customer.email,
        CustomerPhone: quote.customer.phone,
        CustomerAddress: quote.customer.address,
        Subtotal: quote.subtotal,
        TaxAmount: quote.taxAmount,
        Total: quote.total,
        Status: quote.status,
        ValidUntil: quote.validUntil,
        CreatedAt: quote.createdAt,
        ProposalIntro: quote.proposalContent.introduction,
        ProposalScope: quote.proposalContent.scopeOfWork,
        LineItemsJSON: JSON.stringify(quote.lineItems),
      });

      this.logger.info('Quote record created', { recordId: record.id });
      return record.id;
    } catch (error) {
      this.logger.error('Failed to create quote record', { error });
      throw new AirtableError('Failed to create quote record', error as Error);
    }
  }

  /**
   * Update an existing quote record
   */
  async updateQuote(
    recordId: string,
    updates: Partial<{
      status: string;
      sentAt: string;
      pdfUrl: string;
    }>
  ): Promise<void> {
    if (!this.initialized || !this.base) {
      this.logger.warn('Airtable not initialized, skipping update');
      return;
    }

    try {
      const fields: Record<string, string> = {};
      if (updates.status) fields['Status'] = updates.status;
      if (updates.sentAt) fields['SentAt'] = updates.sentAt;
      if (updates.pdfUrl) fields['PDFUrl'] = updates.pdfUrl;

      await this.base(this.tableName).update(recordId, fields);
      this.logger.info('Quote record updated', { recordId, updates });
    } catch (error) {
      this.logger.error('Failed to update quote record', { error, recordId });
      throw new AirtableError('Failed to update quote record', error as Error);
    }
  }

  /**
   * Get a quote record by Airtable record ID
   */
  async getQuote(recordId: string): Promise<QuoteRecord | null> {
    if (!this.initialized || !this.base) {
      this.logger.warn('Airtable not initialized');
      return null;
    }

    try {
      const record = await this.base(this.tableName).find(recordId);
      return {
        id: record.id,
        fields: record.fields as QuoteRecord['fields'],
      };
    } catch (error) {
      this.logger.error('Failed to get quote record', { error, recordId });
      return null;
    }
  }

  /**
   * List quotes by client ID
   */
  async listQuotes(
    clientId: string,
    options: { maxRecords?: number; status?: string } = {}
  ): Promise<QuoteRecord[]> {
    if (!this.initialized || !this.base) {
      this.logger.warn('Airtable not initialized');
      return [];
    }

    try {
      const filterFormulas: string[] = [`{ClientID} = '${clientId}'`];
      if (options.status) {
        filterFormulas.push(`{Status} = '${options.status}'`);
      }

      const records = await this.base(this.tableName)
        .select({
          maxRecords: options.maxRecords || 100,
          filterByFormula: `AND(${filterFormulas.join(', ')})`,
          sort: [{ field: 'CreatedAt', direction: 'desc' }],
        })
        .all();

      return records.map((record) => ({
        id: record.id,
        fields: record.fields as QuoteRecord['fields'],
      }));
    } catch (error) {
      this.logger.error('Failed to list quotes', { error, clientId });
      return [];
    }
  }

  /**
   * Upload attachment to a record
   * Note: Airtable doesn't support direct file uploads via API,
   * so this returns a placeholder URL. In production, you'd upload
   * to a storage service (S3, Cloudflare R2) and store the URL.
   */
  async uploadAttachment(
    recordId: string,
    buffer: Buffer,
    filename: string
  ): Promise<string> {
    if (!this.initialized || !this.base) {
      this.logger.warn('Airtable not initialized, returning mock URL');
      return `https://mock-storage.example.com/${filename}`;
    }

    // In production, upload to S3/R2/etc. and get URL
    // For now, we'll just return a placeholder
    // The actual implementation would:
    // 1. Upload buffer to cloud storage
    // 2. Get public URL
    // 3. Update Airtable record with URL

    this.logger.info('Attachment upload requested', {
      recordId,
      filename,
      size: buffer.length,
    });

    // Placeholder - in production, return actual URL from storage upload
    const pdfUrl = `https://storage.example.com/quotes/${recordId}/${filename}`;

    // Update record with PDF URL
    await this.updateQuote(recordId, { pdfUrl });

    return pdfUrl;
  }

  /**
   * Check if client is initialized
   */
  isInitialized(): boolean {
    return this.initialized;
  }
}

/**
 * Custom error for Airtable operations
 */
export class AirtableError extends Error {
  constructor(
    message: string,
    public originalError?: Error
  ) {
    super(message);
    this.name = 'AirtableError';
  }
}

/**
 * Create an AirtableClient instance
 */
export function createAirtableClient(config?: AirtableConfig): AirtableClient {
  return new AirtableClient(config);
}
