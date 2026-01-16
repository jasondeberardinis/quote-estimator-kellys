/**
 * Calculator Agent
 * Applies pricing rules, calculates labor/materials/markup, generates line items
 */

import {
  IntakeResult,
  CalculationResult,
  LineItem,
  PricingRules,
  Urgency,
  PatioMaterialType,
  ServicePricingMaterial,
} from '../types';
import { getLogger, Logger } from '../utils/logger';

interface CalculatorAgentConfig {
  pricingRules: PricingRules;
}

export class CalculatorAgent {
  private logger: Logger;
  private pricingRules: PricingRules;

  constructor(config: CalculatorAgentConfig) {
    this.logger = getLogger().child({ agent: 'CalculatorAgent' });
    this.pricingRules = config.pricingRules;
  }

  /**
   * Calculate quote based on intake result
   */
  async process(intake: IntakeResult): Promise<CalculationResult> {
    this.logger.info('Calculating quote', {
      serviceType: intake.normalizedServiceType,
      urgency: intake.urgency,
    });

    const lineItems: LineItem[] = [];
    const notes: string[] = [];

    // Get service pricing or use default
    const servicePricing = this.pricingRules.services[intake.normalizedServiceType] ||
      this.pricingRules.services['general'];

    if (!servicePricing) {
      throw new CalculatorError('No pricing available for service type', intake.normalizedServiceType);
    }

    // Calculate labor
    const laborLineItems = this.calculateLabor(intake, servicePricing);
    lineItems.push(...laborLineItems);

    // Calculate materials if applicable
    const materialLineItems = this.calculateMaterials(intake, servicePricing);
    lineItems.push(...materialLineItems);

    // Calculate square footage based pricing if applicable
    if (intake.squareFootage && servicePricing.perSqFtRate) {
      const sqftLineItem = this.calculateSquareFootage(intake, servicePricing);
      if (sqftLineItem) {
        lineItems.push(sqftLineItem);
      }
    }

    // Apply urgency markup
    const urgencyMultiplier = this.getUrgencyMultiplier(intake.urgency);
    if (urgencyMultiplier > 1) {
      notes.push(`${intake.urgency} service: ${((urgencyMultiplier - 1) * 100).toFixed(0)}% markup applied`);
    }

    // Apply urgency to all line items
    const adjustedLineItems = lineItems.map((item) => ({
      ...item,
      unitPrice: item.unitPrice * urgencyMultiplier,
      total: item.total * urgencyMultiplier,
    }));

    // Calculate subtotal
    let subtotal = adjustedLineItems.reduce((sum, item) => sum + item.total, 0);

    // Apply minimum charge if below threshold
    if (subtotal < this.pricingRules.baseRates.minimumCharge) {
      const minimumCharge = this.pricingRules.baseRates.minimumCharge;
      notes.push(`Minimum service charge applied: $${minimumCharge}`);
      subtotal = minimumCharge;
    }

    // Calculate tax
    const taxRate = this.pricingRules.taxRate;
    const taxAmount = subtotal * taxRate;
    const total = subtotal + taxAmount;

    const result: CalculationResult = {
      lineItems: adjustedLineItems,
      subtotal: this.roundCurrency(subtotal),
      taxRate,
      taxAmount: this.roundCurrency(taxAmount),
      total: this.roundCurrency(total),
      appliedMarkups: {
        urgency: urgencyMultiplier > 1 ? urgencyMultiplier : undefined,
        materials: this.pricingRules.markups.materials,
      },
      notes: notes.length > 0 ? notes : undefined,
    };

    this.logger.info('Calculation complete', {
      subtotal: result.subtotal,
      total: result.total,
      lineItemCount: result.lineItems.length,
    });

    return result;
  }

  /**
   * Calculate labor line items
   */
  private calculateLabor(
    intake: IntakeResult,
    servicePricing: PricingRules['services'][string]
  ): LineItem[] {
    const items: LineItem[] = [];
    const laborRate = this.pricingRules.baseRates.labor.standard;
    const estimatedHours = servicePricing.estimatedHours || 2;

    // Adjust hours based on complexity
    let adjustedHours = estimatedHours;
    if (intake.extractedDetails?.complexity === 'simple') {
      adjustedHours = Math.max(1, estimatedHours * 0.75);
    } else if (intake.extractedDetails?.complexity === 'complex') {
      adjustedHours = estimatedHours * 1.5;
    }

    // Base service labor
    items.push({
      description: `${this.formatServiceName(intake.normalizedServiceType)} - Labor`,
      quantity: adjustedHours,
      unit: 'hours',
      unitPrice: laborRate,
      total: this.roundCurrency(adjustedHours * laborRate),
      category: 'labor',
    });

    return items;
  }

  /**
   * Calculate material line items
   */
  private calculateMaterials(
    intake: IntakeResult,
    servicePricing: PricingRules['services'][string]
  ): LineItem[] {
    const items: LineItem[] = [];

    if (!servicePricing.materials) {
      return items;
    }

    const materialMarkup = this.pricingRules.markups.materials;
    const sqFt = intake.squareFootage || 1000; // Default square footage

    for (const material of servicePricing.materials as ServicePricingMaterial[]) {
      // Handle perimeter-based materials (e.g., edge restraints)
      if (material.perimeter) {
        const perimeterItem = this.calculatePerimeterMaterial(material, sqFt, materialMarkup);
        if (perimeterItem) {
          items.push(perimeterItem);
        }
        continue;
      }

      // Handle material variants (e.g., different patio surface materials)
      if (material.variants && intake.patioMaterialType) {
        const variantItem = this.calculateVariantMaterial(
          material,
          sqFt,
          materialMarkup,
          intake.patioMaterialType
        );
        if (variantItem) {
          items.push(variantItem);
        }
        continue;
      }

      // Standard material calculation
      let quantity = 1;

      // Calculate quantity based on square footage if applicable
      if (material.unitsPerSqFt) {
        quantity = Math.ceil(sqFt * material.unitsPerSqFt);
      }

      const unitPrice = material.unitCost * materialMarkup;
      const total = quantity * unitPrice;

      items.push({
        description: material.name,
        quantity,
        unit: 'sq ft',
        unitPrice: this.roundCurrency(unitPrice),
        total: this.roundCurrency(total),
        category: 'materials',
      });
    }

    return items;
  }

  /**
   * Calculate perimeter-based material (e.g., edge restraints)
   */
  private calculatePerimeterMaterial(
    material: ServicePricingMaterial,
    sqFt: number,
    materialMarkup: number
  ): LineItem | null {
    // Estimate perimeter from square footage (assuming roughly square area)
    // Perimeter = 4 * sqrt(area)
    const estimatedPerimeter = Math.ceil(4 * Math.sqrt(sqFt));

    const unitPrice = material.unitCost * materialMarkup;
    const total = estimatedPerimeter * unitPrice;

    return {
      description: `${material.name} (~${estimatedPerimeter} lin ft)`,
      quantity: estimatedPerimeter,
      unit: 'lin ft',
      unitPrice: this.roundCurrency(unitPrice),
      total: this.roundCurrency(total),
      category: 'materials',
    };
  }

  /**
   * Calculate material with variant pricing (e.g., patio surface types)
   */
  private calculateVariantMaterial(
    material: ServicePricingMaterial,
    sqFt: number,
    materialMarkup: number,
    variantType: PatioMaterialType
  ): LineItem | null {
    if (!material.variants) {
      return null;
    }

    // Get the unit cost for the selected variant
    const variantCost = material.variants[variantType] ?? material.unitCost;

    // Calculate quantity based on square footage if applicable
    let quantity = 1;
    if (material.unitsPerSqFt) {
      quantity = Math.ceil(sqFt * material.unitsPerSqFt);
    }

    const unitPrice = variantCost * materialMarkup;
    const total = quantity * unitPrice;

    // Format the variant name for display
    const variantDisplayName = this.formatVariantName(variantType);

    return {
      description: `${variantDisplayName} (${material.name})`,
      quantity,
      unit: 'sq ft',
      unitPrice: this.roundCurrency(unitPrice),
      total: this.roundCurrency(total),
      category: 'materials',
    };
  }

  /**
   * Format variant type for display
   */
  private formatVariantName(variantType: PatioMaterialType): string {
    const displayNames: Record<PatioMaterialType, string> = {
      pavers: 'Concrete Pavers',
      concrete: 'Poured Concrete',
      brick: 'Clay Brick Pavers',
      'natural-stone': 'Natural Flagstone',
    };
    return displayNames[variantType] || variantType;
  }

  /**
   * Calculate square footage based line item
   */
  private calculateSquareFootage(
    intake: IntakeResult,
    servicePricing: PricingRules['services'][string]
  ): LineItem | null {
    if (!intake.squareFootage || !servicePricing.perSqFtRate) {
      return null;
    }

    const sqFt = intake.squareFootage;
    const minimumSqFt = servicePricing.minimumSqFt || 0;
    const effectiveSqFt = Math.max(sqFt, minimumSqFt);
    const rate = servicePricing.perSqFtRate;
    const total = effectiveSqFt * rate;

    return {
      description: `Area coverage (${effectiveSqFt.toLocaleString()} sq ft @ $${rate}/sq ft)`,
      quantity: effectiveSqFt,
      unit: 'sq ft',
      unitPrice: rate,
      total: this.roundCurrency(total),
      category: 'labor',
    };
  }

  /**
   * Get urgency multiplier based on urgency level
   */
  private getUrgencyMultiplier(urgency: Urgency): number {
    switch (urgency) {
      case 'rush':
        return this.pricingRules.markups.rush;
      case 'emergency':
        return this.pricingRules.markups.emergency;
      default:
        return 1;
    }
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
   * Round to currency (2 decimal places)
   */
  private roundCurrency(amount: number): number {
    return Math.round(amount * 100) / 100;
  }

  /**
   * Update pricing rules
   */
  setPricingRules(rules: PricingRules): void {
    this.pricingRules = rules;
  }

  /**
   * Get current pricing rules
   */
  getPricingRules(): PricingRules {
    return this.pricingRules;
  }
}

/**
 * Custom error for calculator failures
 */
export class CalculatorError extends Error {
  constructor(
    message: string,
    public serviceType: string
  ) {
    super(message);
    this.name = 'CalculatorError';
  }
}

/**
 * Create a CalculatorAgent instance
 */
export function createCalculatorAgent(config: CalculatorAgentConfig): CalculatorAgent {
  return new CalculatorAgent(config);
}
