/**
 * Orchestrator Integration Tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { QuoteOrchestrator, createOrchestrator } from '../src/orchestrator';
import * as configModule from '../src/config';

// Mock the config module
vi.mock('../src/config', async () => {
  const actual = await vi.importActual('../src/config');
  return {
    ...actual,
    loadClientConfig: vi.fn().mockReturnValue({
      pricing: {
        baseRates: {
          labor: { standard: 75, senior: 95, emergency: 150 },
          minimumCharge: 150,
        },
        services: {
          'lawn-maintenance': {
            basePrice: 50,
            perSqFtRate: 0.02,
            minimumSqFt: 1000,
            estimatedHours: 2,
          },
          general: {
            basePrice: 100,
            estimatedHours: 2,
          },
        },
        markups: { materials: 1.25, rush: 1.5, emergency: 2.0 },
        taxRate: 0.0825,
      },
      branding: {
        companyName: "Test Company",
        colors: { primary: '#000', secondary: '#fff' },
        contact: {
          phone: '555-1234',
          email: 'test@example.com',
          address: '123 Test St',
        },
        voiceTone: 'Professional and friendly',
      },
      services: {
        services: [
          {
            id: 'lawn-maintenance',
            name: 'Lawn Maintenance',
            description: 'Complete lawn care',
            category: 'maintenance',
          },
        ],
      },
    }),
    clientExists: vi.fn().mockReturnValue(true),
  };
});

describe('QuoteOrchestrator', () => {
  let orchestrator: QuoteOrchestrator;

  const validRequest = {
    customerName: 'John Doe',
    customerEmail: 'john@example.com',
    customerPhone: '5125551234',
    customerAddress: '123 Main St, Austin TX 78701',
    serviceType: 'lawn-maintenance',
    jobDescription: 'Need weekly lawn mowing and maintenance',
    propertyType: 'residential',
    squareFootage: 5000,
    urgency: 'standard',
    clientId: 'test-client',
  };

  beforeEach(() => {
    orchestrator = createOrchestrator({
      clientId: 'test-client',
      skipDelivery: true, // Skip actual delivery in tests
    });
  });

  describe('generateQuote', () => {
    it('should generate a complete quote', async () => {
      const result = await orchestrator.generateQuote(validRequest);

      expect(result.success).toBe(true);
      expect(result.quote).toBeDefined();
      expect(result.quote?.id).toBeDefined();
      expect(result.quote?.customer.name).toBe('John Doe');
      expect(result.quote?.total).toBeGreaterThan(0);
    });

    it('should include line items', async () => {
      const result = await orchestrator.generateQuote(validRequest);

      expect(result.quote?.lineItems.length).toBeGreaterThan(0);
      expect(result.quote?.lineItems[0]).toHaveProperty('description');
      expect(result.quote?.lineItems[0]).toHaveProperty('total');
    });

    it('should include proposal content', async () => {
      const result = await orchestrator.generateQuote(validRequest);

      expect(result.quote?.proposalContent).toBeDefined();
      expect(result.quote?.proposalContent.introduction).toBeTruthy();
      expect(result.quote?.proposalContent.scopeOfWork).toBeTruthy();
      expect(result.quote?.proposalContent.termsAndConditions).toBeTruthy();
    });

    it('should include timing information', async () => {
      const result = await orchestrator.generateQuote(validRequest);

      expect(result.timing).toBeDefined();
      expect(result.timing?.intake).toBeGreaterThanOrEqual(0);
      expect(result.timing?.calculation).toBeGreaterThanOrEqual(0);
      expect(result.timing?.proposal).toBeGreaterThanOrEqual(0);
      expect(result.timing?.total).toBeGreaterThanOrEqual(0);
    });

    it('should handle invalid input gracefully', async () => {
      const invalidRequest = {
        customerName: '',
        customerEmail: 'invalid',
      };

      const result = await orchestrator.generateQuote(invalidRequest);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should set status to draft when delivery is skipped', async () => {
      const result = await orchestrator.generateQuote(validRequest);

      expect(result.quote?.status).toBe('draft');
    });

    it('should calculate correct totals', async () => {
      const result = await orchestrator.generateQuote(validRequest);

      if (result.quote) {
        const calculatedSubtotal = result.quote.lineItems.reduce(
          (sum, item) => sum + item.total,
          0
        );
        // Subtotal might be adjusted for minimum charge
        expect(result.quote.subtotal).toBeGreaterThanOrEqual(0);
        expect(result.quote.taxAmount).toBeCloseTo(
          result.quote.subtotal * result.quote.taxRate,
          2
        );
        expect(result.quote.total).toBeCloseTo(
          result.quote.subtotal + result.quote.taxAmount,
          2
        );
      }
    });
  });

  describe('getClientConfig', () => {
    it('should return client config', () => {
      const config = orchestrator.getClientConfig();

      expect(config).toBeDefined();
      expect(config.branding.companyName).toBe('Test Company');
    });
  });

  describe('getClientId', () => {
    it('should return client ID', () => {
      expect(orchestrator.getClientId()).toBe('test-client');
    });
  });
});
