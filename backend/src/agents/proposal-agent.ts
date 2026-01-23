/**
 * Proposal Agent
 * Generates professional proposal content using Claude AI
 */

import {
  IntakeResult,
  CalculationResult,
  ProposalResult,
  ProposalContent,
  BrandingConfig,
} from '../types';
import { getLogger, Logger } from '../utils/logger';
import { ClaudeClient, getClaudeClient } from '../utils/claude-client';

interface ProposalAgentConfig {
  branding: BrandingConfig;
  claudeClient?: ClaudeClient;
}

export class ProposalAgent {
  private logger: Logger;
  private branding: BrandingConfig;
  private claudeClient: ClaudeClient;

  constructor(config: ProposalAgentConfig) {
    this.logger = getLogger().child({ agent: 'ProposalAgent' });
    this.branding = config.branding;
    this.claudeClient = config.claudeClient || getClaudeClient();
  }

  /**
   * Generate proposal content based on intake and calculation
   */
  async process(
    intake: IntakeResult,
    calculation: CalculationResult
  ): Promise<ProposalResult> {
    this.logger.info('Generating proposal content', {
      customerName: intake.customer.name,
      serviceType: intake.normalizedServiceType,
    });

    const systemPrompt = this.buildSystemPrompt();
    const userPrompt = this.buildUserPrompt(intake, calculation);

    const response = await this.claudeClient.sendMessage({
      systemPrompt,
      userPrompt,
      temperature: 0.7,
      maxTokens: 2000,
    });

    const proposalContent = this.parseResponse(response.content);

    const result: ProposalResult = {
      proposalContent,
      generatedAt: new Date().toISOString(),
      modelUsed: this.claudeClient.getModel(),
      tokenUsage: {
        input: response.usage.inputTokens,
        output: response.usage.outputTokens,
      },
    };

    this.logger.info('Proposal content generated', {
      tokenUsage: result.tokenUsage,
    });

    return result;
  }

  /**
   * Build the system prompt for Claude
   */
  private buildSystemPrompt(): string {
    return `You are a professional proposal writer for ${this.branding.companyName}.

BRAND VOICE: ${this.branding.voiceTone}
${this.branding.tagline ? `TAGLINE: ${this.branding.tagline}` : ''}

Your task is to generate professional, personalized proposal content for service quotes.
The content should be warm yet professional, building trust and demonstrating expertise.

You must respond in JSON format with these exact fields:
{
  "introduction": "A personalized greeting and introduction (2-3 sentences)",
  "scopeOfWork": "Detailed description of work to be performed (3-5 sentences)",
  "timeline": "Expected timeline and scheduling information (2-3 sentences)",
  "warranty": "Warranty and guarantee information (2-3 sentences)",
  "termsAndConditions": "Brief terms (payment terms, cancellation policy, etc.) (3-4 sentences)"
}

Guidelines:
- Use the customer's name naturally
- Reference their specific service needs
- Be specific about the work involved
- Keep language clear and jargon-free
- Project confidence and reliability
- Include relevant details from the job description
- Match the brand voice exactly`;
  }

  /**
   * Build the user prompt with job details
   */
  private buildUserPrompt(intake: IntakeResult, calculation: CalculationResult): string {
    const lineItemsSummary = calculation.lineItems
      .map((item) => `- ${item.description}: $${item.total.toFixed(2)}`)
      .join('\n');

    return `Generate proposal content for this quote:

CUSTOMER INFORMATION:
- Name: ${intake.customer.name}
- Property Type: ${intake.propertyType}
- Address: ${intake.customer.address}

SERVICE DETAILS:
- Service Type: ${this.formatServiceName(intake.normalizedServiceType)}
- Job Description: ${intake.jobDescription}
- Urgency: ${intake.urgency}
${intake.squareFootage ? `- Area: ${intake.squareFootage.toLocaleString()} sq ft` : ''}
${intake.specialRequests ? `- Special Requests: ${intake.specialRequests}` : ''}
${intake.preferredDate ? `- Preferred Date: ${intake.preferredDate}` : ''}

QUOTE SUMMARY:
${lineItemsSummary}
- Subtotal: $${calculation.subtotal.toFixed(2)}
- Tax (${(calculation.taxRate * 100).toFixed(1)}%): $${calculation.taxAmount.toFixed(2)}
- TOTAL: $${calculation.total.toFixed(2)}

${calculation.notes ? `NOTES: ${calculation.notes.join('; ')}` : ''}

Generate the proposal content JSON now:`;
  }

  /**
   * Parse Claude's response into ProposalContent
   */
  private parseResponse(content: string): ProposalContent {
    try {
      // Extract JSON from response (handle markdown code blocks)
      let jsonStr = content;
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        jsonStr = jsonMatch[1]!;
      }

      const parsed = JSON.parse(jsonStr.trim());

      // Validate required fields
      const required = ['introduction', 'scopeOfWork', 'timeline', 'warranty', 'termsAndConditions'];
      for (const field of required) {
        if (!parsed[field] || typeof parsed[field] !== 'string') {
          throw new Error(`Missing or invalid field: ${field}`);
        }
      }

      return {
        introduction: parsed.introduction,
        scopeOfWork: parsed.scopeOfWork,
        timeline: parsed.timeline,
        warranty: parsed.warranty,
        termsAndConditions: parsed.termsAndConditions,
      };
    } catch (error) {
      this.logger.error('Failed to parse proposal response', { error, content });

      // Return fallback content
      return this.getFallbackContent();
    }
  }

  /**
   * Get fallback proposal content if AI generation fails
   */
  private getFallbackContent(): ProposalContent {
    return {
      introduction: `Thank you for choosing ${this.branding.companyName}. We're pleased to provide you with this estimate for your project.`,
      scopeOfWork: `Our team will complete the requested services according to industry best practices and high quality standards. All work will be performed by trained professionals using appropriate equipment and materials.`,
      timeline: `Work will be scheduled at your earliest convenience. We will confirm the exact date and time with you prior to arrival. Most projects are completed within the estimated timeframe.`,
      warranty: `All work is backed by our satisfaction guarantee. We stand behind our services and will address any concerns promptly. Materials used carry their manufacturer's warranty.`,
      termsAndConditions: `Payment is due upon completion of work. We accept cash, check, and major credit cards. Cancellations require 24-hour notice. This quote is valid for 30 days from the date of issue.`,
    };
  }

  /**
   * Format service name for display
   */
  private formatServiceName(serviceType: string): string {
    return serviceType
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  /**
   * Update branding config
   */
  setBranding(branding: BrandingConfig): void {
    this.branding = branding;
  }
}

/**
 * Create a ProposalAgent instance
 */
export function createProposalAgent(config: ProposalAgentConfig): ProposalAgent {
  return new ProposalAgent(config);
}
