/**
 * Calculator Agent Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { CalculatorAgent, createCalculatorAgent, CalculatorError } from '../../src/agents/calculator-agent';
import { IntakeResult, PricingRules } from '../../src/types';

describe('CalculatorAgent', () => {
  let agent: CalculatorAgent;

  const mockPricingRules: PricingRules = {
    baseRates: {
      labor: {
        standard: 75,
        senior: 95,
        emergency: 150,
      },
      minimumCharge: 150,
    },
    services: {
      'lawn-maintenance': {
        basePrice: 50,
        perSqFtRate: 0.02,
        minimumSqFt: 1000,
        estimatedHours: 2,
        materials: [
          { name: 'Fuel', unitCost: 10, unitsPerSqFt: 0.001 },
        ],
      },
      'general': {
        basePrice: 100,
        estimatedHours: 2,
      },
    },
    markups: {
      materials: 1.25,
      rush: 1.5,
      emergency: 2.0,
    },
    taxRate: 0.0825,
  };

  const mockIntake: IntakeResult = {
    customer: {
      name: 'John Doe',
      email: 'john@example.com',
      phone: '(512) 555-1234',
      address: '123 Main St',
    },
    serviceType: 'lawn-maintenance',
    normalizedServiceType: 'lawn-maintenance',
    jobDescription: 'Weekly lawn maintenance',
    propertyType: 'residential',
    squareFootage: 5000,
    urgency: 'standard',
    extractedDetails: {
      complexity: 'moderate',
    },
  };

  beforeEach(() => {
    agent = createCalculatorAgent({ pricingRules: mockPricingRules });
  });

  describe('process', () => {
    it('should calculate labor costs correctly', async () => {
      const result = await agent.process(mockIntake);

      const laborItem = result.lineItems.find((item) => item.category === 'labor');
      expect(laborItem).toBeDefined();
      expect(laborItem?.unitPrice).toBe(75);
    });

    it('should calculate square footage costs', async () => {
      const result = await agent.process(mockIntake);

      const sqftItem = result.lineItems.find((item) =>
        item.description.includes('sq ft')
      );
      expect(sqftItem).toBeDefined();
      // 5000 sq ft * 0.02 = 100
      expect(sqftItem?.total).toBe(100);
    });

    it('should apply material markup', async () => {
      const result = await agent.process(mockIntake);

      const materialItem = result.lineItems.find((item) => item.category === 'materials');
      expect(materialItem).toBeDefined();
      // Fuel: 10 * 1.25 = 12.5 per unit
      expect(materialItem?.unitPrice).toBeCloseTo(12.5);
    });

    it('should calculate tax correctly', async () => {
      const result = await agent.process(mockIntake);

      expect(result.taxRate).toBe(0.0825);
      expect(result.taxAmount).toBeCloseTo(result.subtotal * 0.0825, 2);
    });

    it('should calculate total correctly', async () => {
      const result = await agent.process(mockIntake);

      expect(result.total).toBeCloseTo(result.subtotal + result.taxAmount, 2);
    });

    it('should apply rush markup', async () => {
      const rushIntake = { ...mockIntake, urgency: 'rush' as const };
      const standardResult = await agent.process(mockIntake);
      const rushResult = await agent.process(rushIntake);

      // Rush should be 1.5x the standard
      expect(rushResult.subtotal).toBeCloseTo(standardResult.subtotal * 1.5, 0);
    });

    it('should apply emergency markup', async () => {
      const emergencyIntake = { ...mockIntake, urgency: 'emergency' as const };
      const standardResult = await agent.process(mockIntake);
      const emergencyResult = await agent.process(emergencyIntake);

      // Emergency should be 2x the standard
      expect(emergencyResult.subtotal).toBeCloseTo(standardResult.subtotal * 2, 0);
    });

    it('should apply minimum charge', async () => {
      const smallIntake = {
        ...mockIntake,
        squareFootage: 100,
        normalizedServiceType: 'general',
      };
      const result = await agent.process(smallIntake);

      // Should apply minimum charge of 150
      expect(result.subtotal).toBeGreaterThanOrEqual(150);
    });

    it('should adjust hours for complexity', async () => {
      const simpleIntake = {
        ...mockIntake,
        extractedDetails: { complexity: 'simple' as const },
      };
      const complexIntake = {
        ...mockIntake,
        extractedDetails: { complexity: 'complex' as const },
      };

      const simpleResult = await agent.process(simpleIntake);
      const complexResult = await agent.process(complexIntake);

      // Complex should cost more than simple
      expect(complexResult.subtotal).toBeGreaterThan(simpleResult.subtotal);
    });

    it('should use general pricing for unknown services', async () => {
      const unknownIntake = {
        ...mockIntake,
        normalizedServiceType: 'unknown-service',
      };
      const result = await agent.process(unknownIntake);

      expect(result.lineItems.length).toBeGreaterThan(0);
    });
  });
});
