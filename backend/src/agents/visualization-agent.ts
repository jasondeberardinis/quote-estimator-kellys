/**
 * Visualization Agent
 * Orchestrates AI image generation for patio and other visualization services
 */

import {
  IntakeResult,
  VisualizationResult,
  PatioMaterialType,
} from '../types';
import { getLogger, Logger } from '../utils/logger';
import {
  generatePatioVisualization,
  isGeminiImageAvailable,
} from '../integrations/gemini-image';

interface VisualizationAgentConfig {
  enabled?: boolean;
}

export class VisualizationAgent {
  private logger: Logger;
  private enabled: boolean;

  constructor(config: VisualizationAgentConfig = {}) {
    this.logger = getLogger().child({ agent: 'VisualizationAgent' });
    this.enabled = config.enabled ?? true;
  }

  /**
   * Check if visualization should be generated for this intake
   */
  shouldGenerateVisualization(intake: IntakeResult): boolean {
    // Must have a site photo
    if (!intake.sitePhotoBuffer) {
      this.logger.debug('No site photo provided, skipping visualization');
      return false;
    }

    // Must be a visualization-supported service (currently only patio)
    const visualizationServices = ['patio-build-out'];
    if (!visualizationServices.includes(intake.normalizedServiceType)) {
      this.logger.debug('Service does not support visualization', {
        service: intake.normalizedServiceType,
      });
      return false;
    }

    // Must have Gemini API configured
    if (!isGeminiImageAvailable()) {
      this.logger.warn('Gemini API not configured, skipping visualization');
      return false;
    }

    // Agent must be enabled
    if (!this.enabled) {
      this.logger.debug('Visualization agent is disabled');
      return false;
    }

    return true;
  }

  /**
   * Process visualization request
   */
  async process(intake: IntakeResult): Promise<VisualizationResult | null> {
    if (!this.shouldGenerateVisualization(intake)) {
      return null;
    }

    this.logger.info('Starting visualization generation', {
      service: intake.normalizedServiceType,
      materialType: intake.patioMaterialType,
      squareFootage: intake.squareFootage,
    });

    try {
      const result = await this.generateVisualization(intake);

      this.logger.info('Visualization generated successfully', {
        outputSize: result.imageBuffer.length,
        mimeType: result.mimeType,
      });

      return result;
    } catch (error) {
      // Log error but don't fail the entire quote process
      this.logger.error('Visualization generation failed', {
        error: (error as Error).message,
        service: intake.normalizedServiceType,
      });

      // Return null to indicate visualization couldn't be generated
      // The quote can still proceed without the visualization
      return null;
    }
  }

  /**
   * Generate visualization based on service type
   */
  private async generateVisualization(intake: IntakeResult): Promise<VisualizationResult> {
    switch (intake.normalizedServiceType) {
      case 'patio-build-out':
        return this.generatePatioVisualization(intake);
      default:
        throw new VisualizationError(`Unsupported visualization service: ${intake.normalizedServiceType}`);
    }
  }

  /**
   * Generate patio visualization
   */
  private async generatePatioVisualization(intake: IntakeResult): Promise<VisualizationResult> {
    if (!intake.sitePhotoBuffer) {
      throw new VisualizationError('Site photo is required for patio visualization');
    }

    const materialType: PatioMaterialType = intake.patioMaterialType || 'pavers';

    const result = await generatePatioVisualization({
      originalImageBuffer: intake.sitePhotoBuffer,
      patioDescription: intake.jobDescription,
      squareFootage: intake.squareFootage,
      materialType,
    });

    return {
      imageBuffer: result.imageBuffer,
      mimeType: result.mimeType,
      prompt: result.prompt,
      generatedAt: new Date().toISOString(),
    };
  }

  /**
   * Enable/disable visualization generation
   */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.logger.info(`Visualization agent ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Check if visualization is available
   */
  isAvailable(): boolean {
    return this.enabled && isGeminiImageAvailable();
  }
}

/**
 * Custom error for visualization operations
 */
export class VisualizationError extends Error {
  constructor(
    message: string,
    public originalError?: Error
  ) {
    super(message);
    this.name = 'VisualizationError';
  }
}

/**
 * Create a VisualizationAgent instance
 */
export function createVisualizationAgent(config?: VisualizationAgentConfig): VisualizationAgent {
  return new VisualizationAgent(config);
}
