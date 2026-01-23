/**
 * Intake Agent
 * Parses incoming webhook data, validates customer info, identifies service type
 */

import {
  QuoteRequest,
  QuoteRequestSchema,
  IntakeResult,
  CustomerInfo,
  ServiceCatalog,
} from '../types';
import { getLogger, Logger } from '../utils/logger';
import { ClaudeClient } from '../utils/claude-client';

interface IntakeAgentConfig {
  serviceCatalog?: ServiceCatalog;
  useAiServiceMatching?: boolean;
  claudeClient?: ClaudeClient;
}

export class IntakeAgent {
  private logger: Logger;
  private serviceCatalog: ServiceCatalog;
  private useAiServiceMatching: boolean;
  private claudeClient: ClaudeClient | null;

  constructor(config: IntakeAgentConfig = {}) {
    this.logger = getLogger().child({ agent: 'IntakeAgent' });
    this.serviceCatalog = config.serviceCatalog || { services: [] };
    this.useAiServiceMatching = config.useAiServiceMatching ?? false;
    this.claudeClient = config.claudeClient || null;
  }

  /**
   * Process incoming quote request and return structured intake result
   */
  async process(rawInput: unknown): Promise<IntakeResult> {
    this.logger.info('Processing intake request');

    // Step 1: Validate input with Zod
    const validatedInput = this.validateInput(rawInput);

    // Step 2: Normalize customer data
    const customer = this.normalizeCustomerData(validatedInput);

    // Step 3: Identify/normalize service type
    const normalizedServiceType = await this.normalizeServiceType(
      validatedInput.serviceType,
      validatedInput.jobDescription
    );

    // Step 4: Extract additional details from job description
    const extractedDetails = this.extractJobDetails(validatedInput.jobDescription);

    const result: IntakeResult = {
      customer,
      serviceType: validatedInput.serviceType,
      normalizedServiceType,
      jobDescription: validatedInput.jobDescription,
      propertyType: validatedInput.propertyType,
      squareFootage: validatedInput.squareFootage,
      urgency: validatedInput.urgency,
      preferredDate: validatedInput.preferredDate,
      specialRequests: validatedInput.specialRequests,
      extractedDetails,
      // Patio-specific fields
      patioMaterialType: validatedInput.patioMaterialType,
      sitePhotoBuffer: validatedInput.sitePhotoBuffer,
    };

    this.logger.info('Intake processing complete', {
      serviceType: normalizedServiceType,
      propertyType: validatedInput.propertyType,
      urgency: validatedInput.urgency,
      hasSitePhoto: !!validatedInput.sitePhotoBuffer,
      patioMaterialType: validatedInput.patioMaterialType,
    });

    return result;
  }

  /**
   * Validate input against Zod schema
   */
  private validateInput(rawInput: unknown): QuoteRequest {
    try {
      return QuoteRequestSchema.parse(rawInput);
    } catch (error) {
      this.logger.error('Input validation failed', { error });
      throw new IntakeValidationError(
        'Invalid quote request data',
        error instanceof Error ? error.message : 'Unknown validation error'
      );
    }
  }

  /**
   * Normalize customer data (phone formatting, address cleanup)
   */
  private normalizeCustomerData(input: QuoteRequest): CustomerInfo {
    return {
      name: this.normalizeName(input.customerName),
      email: input.customerEmail.toLowerCase().trim(),
      phone: this.normalizePhone(input.customerPhone),
      address: this.normalizeAddress(input.customerAddress),
    };
  }

  /**
   * Normalize customer name (title case, trim)
   */
  private normalizeName(name: string): string {
    return name
      .trim()
      .split(' ')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join(' ');
  }

  /**
   * Normalize phone number to consistent format
   */
  private normalizePhone(phone: string): string {
    // Remove all non-digits
    const digits = phone.replace(/\D/g, '');

    // Format as (XXX) XXX-XXXX for US numbers
    if (digits.length === 10) {
      return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
    }

    // Handle 11-digit numbers starting with 1
    if (digits.length === 11 && digits.startsWith('1')) {
      return `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
    }

    // Return as-is if non-standard
    return phone.trim();
  }

  /**
   * Normalize address (basic cleanup)
   */
  private normalizeAddress(address: string): string {
    return address
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/,\s*/g, ', ');
  }

  /**
   * Normalize service type to match catalog
   */
  private async normalizeServiceType(
    serviceType: string,
    jobDescription: string
  ): Promise<string> {
    const normalizedInput = serviceType.toLowerCase().trim().replace(/\s+/g, '-');

    // Try exact match first
    const exactMatch = this.serviceCatalog.services.find(
      (s) => s.id === normalizedInput || s.name.toLowerCase() === serviceType.toLowerCase()
    );
    if (exactMatch) {
      return exactMatch.id;
    }

    // Try keyword match
    const keywordMatch = this.serviceCatalog.services.find((s) =>
      s.keywords?.some(
        (kw) =>
          serviceType.toLowerCase().includes(kw.toLowerCase()) ||
          kw.toLowerCase().includes(serviceType.toLowerCase())
      )
    );
    if (keywordMatch) {
      return keywordMatch.id;
    }

    // Use AI matching if enabled and available
    if (this.useAiServiceMatching && this.claudeClient && this.serviceCatalog.services.length > 0) {
      const aiMatch = await this.matchServiceWithAI(serviceType, jobDescription);
      if (aiMatch) {
        return aiMatch;
      }
    }

    // Return normalized input as fallback (will use general pricing)
    return normalizedInput || 'general';
  }

  /**
   * Use Claude to match service type to catalog
   */
  private async matchServiceWithAI(
    serviceType: string,
    jobDescription: string
  ): Promise<string | null> {
    if (!this.claudeClient) return null;

    const serviceList = this.serviceCatalog.services
      .map((s) => `- ${s.id}: ${s.name} (${s.description})`)
      .join('\n');

    try {
      const response = await this.claudeClient.sendMessage({
        systemPrompt: `You are a service type classifier. Given a customer's requested service and job description, match it to the most appropriate service from the catalog. Respond with ONLY the service ID, nothing else. If no match is found, respond with "general".`,
        userPrompt: `Service requested: "${serviceType}"
Job description: "${jobDescription}"

Available services:
${serviceList}

Best matching service ID:`,
        temperature: 0,
        maxTokens: 50,
      });

      const matchedId = response.content.trim().toLowerCase();
      const validService = this.serviceCatalog.services.find((s) => s.id === matchedId);
      return validService ? validService.id : null;
    } catch (error) {
      this.logger.warn('AI service matching failed', { error });
      return null;
    }
  }

  /**
   * Extract additional job details from description
   */
  private extractJobDetails(description: string): IntakeResult['extractedDetails'] {
    const lowerDesc = description.toLowerCase();

    // Estimate complexity based on keywords
    let complexity: 'simple' | 'moderate' | 'complex' = 'moderate';
    const simpleKeywords = ['simple', 'basic', 'small', 'quick', 'minor'];
    const complexKeywords = ['complex', 'large', 'major', 'extensive', 'complete', 'full'];

    if (simpleKeywords.some((kw) => lowerDesc.includes(kw))) {
      complexity = 'simple';
    } else if (complexKeywords.some((kw) => lowerDesc.includes(kw))) {
      complexity = 'complex';
    }

    // Extract size mentions
    let estimatedSize: string | undefined;
    const sizeMatch = description.match(/(\d+(?:,\d+)?)\s*(sq\.?\s*ft|square\s*feet|acres?|yards?)/i);
    if (sizeMatch) {
      estimatedSize = sizeMatch[0];
    }

    // Identify additional services mentioned
    const additionalServices: string[] = [];
    const serviceKeywords = [
      'cleanup',
      'removal',
      'hauling',
      'disposal',
      'installation',
      'repair',
      'maintenance',
      'inspection',
    ];
    serviceKeywords.forEach((kw) => {
      if (lowerDesc.includes(kw)) {
        additionalServices.push(kw);
      }
    });

    return {
      complexity,
      estimatedSize,
      additionalServices: additionalServices.length > 0 ? additionalServices : undefined,
    };
  }

  /**
   * Set service catalog (for updating after initialization)
   */
  setServiceCatalog(catalog: ServiceCatalog): void {
    this.serviceCatalog = catalog;
  }

  /**
   * Enable/disable AI service matching
   */
  setAiServiceMatching(enabled: boolean, claudeClient?: ClaudeClient): void {
    this.useAiServiceMatching = enabled;
    if (claudeClient) {
      this.claudeClient = claudeClient;
    }
  }
}

/**
 * Custom error for intake validation failures
 */
export class IntakeValidationError extends Error {
  constructor(
    message: string,
    public validationDetails: string
  ) {
    super(message);
    this.name = 'IntakeValidationError';
  }
}

/**
 * Create an IntakeAgent instance
 */
export function createIntakeAgent(config?: IntakeAgentConfig): IntakeAgent {
  return new IntakeAgent(config);
}
