/**
 * Quote Orchestrator
 * Coordinates the multi-agent pipeline: Intake → Calculator → Proposal → Delivery
 */

import {
  Quote,
  ClientConfig,
  IntakeResult,
  CalculationResult,
  ProposalResult,
  DeliveryResult,
  VisualizationResult,
} from './types';
import { loadClientConfig } from './config';
import { getLogger, Logger } from './utils/logger';
import { getClaudeClient, ClaudeClient } from './utils/claude-client';
import { IntakeAgent, createIntakeAgent } from './agents/intake-agent';
import { CalculatorAgent, createCalculatorAgent } from './agents/calculator-agent';
import { ProposalAgent, createProposalAgent } from './agents/proposal-agent';
import { DeliveryAgent, createDeliveryAgent } from './agents/delivery-agent';
import { VisualizationAgent, createVisualizationAgent } from './agents/visualization-agent';

interface OrchestratorConfig {
  clientId: string;
  skipDelivery?: boolean;
  skipEmail?: boolean;
  skipPdf?: boolean;
  skipVisualization?: boolean;
  claudeClient?: ClaudeClient;
}

interface OrchestratorResult {
  success: boolean;
  quote?: Quote;
  delivery?: DeliveryResult;
  visualization?: VisualizationResult;
  error?: string;
  timing?: {
    intake: number;
    calculation: number;
    proposal: number;
    visualization: number;
    delivery: number;
    total: number;
  };
}

export class QuoteOrchestrator {
  private logger: Logger;
  private clientId: string;
  private clientConfig: ClientConfig;
  private claudeClient: ClaudeClient;
  private skipDelivery: boolean;
  private skipEmail: boolean;
  private skipPdf: boolean;
  private skipVisualization: boolean;

  // Agents
  private intakeAgent: IntakeAgent;
  private calculatorAgent: CalculatorAgent;
  private proposalAgent: ProposalAgent;
  private deliveryAgent: DeliveryAgent;
  private visualizationAgent: VisualizationAgent;

  constructor(config: OrchestratorConfig) {
    this.logger = getLogger().child({
      component: 'Orchestrator',
      clientId: config.clientId,
    });
    this.clientId = config.clientId;
    this.skipDelivery = config.skipDelivery ?? false;
    this.skipEmail = config.skipEmail ?? false;
    this.skipPdf = config.skipPdf ?? false;
    this.skipVisualization = config.skipVisualization ?? false;

    // Load client configuration
    this.clientConfig = loadClientConfig(config.clientId);
    this.logger.info('Client config loaded', { clientId: config.clientId });

    // Initialize Claude client
    this.claudeClient = config.claudeClient || getClaudeClient();

    // Initialize agents
    this.intakeAgent = createIntakeAgent({
      serviceCatalog: this.clientConfig.services,
      useAiServiceMatching: true,
      claudeClient: this.claudeClient,
    });

    this.calculatorAgent = createCalculatorAgent({
      pricingRules: this.clientConfig.pricing,
    });

    this.proposalAgent = createProposalAgent({
      branding: this.clientConfig.branding,
      claudeClient: this.claudeClient,
    });

    this.deliveryAgent = createDeliveryAgent({
      branding: this.clientConfig.branding,
      clientId: this.clientId,
      skipEmail: this.skipEmail,
      skipPdf: this.skipPdf,
    });

    this.visualizationAgent = createVisualizationAgent({
      enabled: !this.skipVisualization,
    });

    this.logger.info('Orchestrator initialized');
  }

  /**
   * Generate a quote from raw request data
   */
  async generateQuote(request: unknown): Promise<OrchestratorResult> {
    const startTime = Date.now();
    const timing = {
      intake: 0,
      calculation: 0,
      proposal: 0,
      visualization: 0,
      delivery: 0,
      total: 0,
    };

    this.logger.info('Starting quote generation pipeline');

    try {
      // Step 1: Intake
      const intakeStart = Date.now();
      const intakeResult = await this.intakeAgent.process(request);
      timing.intake = Date.now() - intakeStart;
      this.logger.info('Intake complete', {
        serviceType: intakeResult.normalizedServiceType,
        timing: timing.intake,
      });

      // Step 2: Calculation
      const calcStart = Date.now();
      const calculationResult = await this.calculatorAgent.process(intakeResult);
      timing.calculation = Date.now() - calcStart;
      this.logger.info('Calculation complete', {
        total: calculationResult.total,
        timing: timing.calculation,
      });

      // Step 3: Proposal Generation
      const proposalStart = Date.now();
      const proposalResult = await this.proposalAgent.process(intakeResult, calculationResult);
      timing.proposal = Date.now() - proposalStart;
      this.logger.info('Proposal complete', {
        timing: timing.proposal,
      });

      // Step 4: Visualization (optional - for services that support it)
      let visualizationResult: VisualizationResult | null = null;
      if (!this.skipVisualization) {
        const vizStart = Date.now();
        visualizationResult = await this.visualizationAgent.process(intakeResult);
        timing.visualization = Date.now() - vizStart;
        if (visualizationResult) {
          this.logger.info('Visualization complete', {
            mimeType: visualizationResult.mimeType,
            timing: timing.visualization,
          });
        } else {
          this.logger.debug('Visualization skipped (not applicable or unavailable)');
        }
      }

      // Step 5: Delivery (optional)
      let deliveryResult: DeliveryResult | undefined;
      if (!this.skipDelivery) {
        const deliveryStart = Date.now();
        deliveryResult = await this.deliveryAgent.process(
          intakeResult,
          calculationResult,
          proposalResult,
          visualizationResult ?? undefined
        );
        timing.delivery = Date.now() - deliveryStart;
        this.logger.info('Delivery complete', {
          quoteId: deliveryResult.quoteId,
          emailSent: deliveryResult.emailSent,
          visualizationIncluded: deliveryResult.visualizationIncluded,
          timing: timing.delivery,
        });
      }

      timing.total = Date.now() - startTime;

      // Build quote object
      const quote = this.buildQuote(
        deliveryResult?.quoteId || `draft-${Date.now()}`,
        intakeResult,
        calculationResult,
        proposalResult,
        deliveryResult
      );

      this.logger.info('Quote generation complete', {
        quoteId: quote.id,
        total: quote.total,
        timing,
      });

      return {
        success: true,
        quote,
        delivery: deliveryResult,
        visualization: visualizationResult ?? undefined,
        timing,
      };
    } catch (error) {
      timing.total = Date.now() - startTime;
      const errorMessage = (error as Error).message;

      this.logger.error('Quote generation failed', {
        error: errorMessage,
        timing,
      });

      return {
        success: false,
        error: errorMessage,
        timing,
      };
    }
  }

  /**
   * Build the final Quote object
   */
  private buildQuote(
    quoteId: string,
    intake: IntakeResult,
    calculation: CalculationResult,
    proposal: ProposalResult,
    delivery?: DeliveryResult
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
      status: delivery?.emailSent ? 'sent' : 'draft',
      validUntil: validUntil.toISOString(),
      createdAt: now.toISOString(),
      sentAt: delivery?.sentAt,
      pdfUrl: delivery?.pdfUrl,
      airtableRecordId: delivery?.airtableRecordId,
    };
  }

  /**
   * Reload client configuration
   */
  reloadConfig(): void {
    this.clientConfig = loadClientConfig(this.clientId, false);

    // Update agents with new config
    this.intakeAgent.setServiceCatalog(this.clientConfig.services);
    this.calculatorAgent.setPricingRules(this.clientConfig.pricing);
    this.proposalAgent.setBranding(this.clientConfig.branding);
    this.deliveryAgent.setBranding(this.clientConfig.branding);

    this.logger.info('Config reloaded');
  }

  /**
   * Get client ID
   */
  getClientId(): string {
    return this.clientId;
  }

  /**
   * Get client config
   */
  getClientConfig(): ClientConfig {
    return this.clientConfig;
  }
}

/**
 * Create an Orchestrator instance
 */
export function createOrchestrator(config: OrchestratorConfig): QuoteOrchestrator {
  return new QuoteOrchestrator(config);
}
