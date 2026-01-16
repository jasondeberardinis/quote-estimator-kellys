/**
 * Intake Agent Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { IntakeAgent, createIntakeAgent, IntakeValidationError } from '../../src/agents/intake-agent';
import { ServiceCatalog } from '../../src/types';

describe('IntakeAgent', () => {
  let agent: IntakeAgent;
  const mockServiceCatalog: ServiceCatalog = {
    services: [
      {
        id: 'lawn-maintenance',
        name: 'Lawn Maintenance',
        description: 'Complete lawn care',
        category: 'maintenance',
        keywords: ['lawn', 'grass', 'mowing'],
      },
      {
        id: 'tree-trimming',
        name: 'Tree Trimming',
        description: 'Tree pruning services',
        category: 'tree-care',
        keywords: ['tree', 'trim', 'prune'],
      },
    ],
  };

  beforeEach(() => {
    agent = createIntakeAgent({
      serviceCatalog: mockServiceCatalog,
      useAiServiceMatching: false,
    });
  });

  describe('process', () => {
    const validRequest = {
      customerName: 'john doe',
      customerEmail: 'JOHN@EXAMPLE.COM',
      customerPhone: '5125551234',
      customerAddress: '123  Main St,  Austin TX',
      serviceType: 'lawn-maintenance',
      jobDescription: 'Need weekly lawn mowing for my property',
      propertyType: 'residential',
      squareFootage: 5000,
      urgency: 'standard',
      clientId: 'test-client',
    };

    it('should process valid input and normalize data', async () => {
      const result = await agent.process(validRequest);

      expect(result.customer.name).toBe('John Doe');
      expect(result.customer.email).toBe('john@example.com');
      expect(result.customer.phone).toBe('(512) 555-1234');
      expect(result.customer.address).toBe('123 Main St, Austin TX');
    });

    it('should normalize service type to match catalog', async () => {
      const result = await agent.process(validRequest);
      expect(result.normalizedServiceType).toBe('lawn-maintenance');
    });

    it('should match service by keywords', async () => {
      const request = {
        ...validRequest,
        serviceType: 'tree work',
        jobDescription: 'Need to trim some trees',
      };
      const result = await agent.process(request);
      expect(result.normalizedServiceType).toBe('tree-trimming');
    });

    it('should extract job complexity from description', async () => {
      const simpleRequest = {
        ...validRequest,
        jobDescription: 'Simple small yard mowing needed',
      };
      const result = await agent.process(simpleRequest);
      expect(result.extractedDetails?.complexity).toBe('simple');
    });

    it('should extract size from description', async () => {
      const request = {
        ...validRequest,
        jobDescription: 'Need mowing for approximately 3,000 sq ft yard',
      };
      const result = await agent.process(request);
      expect(result.extractedDetails?.estimatedSize).toContain('3,000');
    });

    it('should throw validation error for invalid input', async () => {
      const invalidRequest = {
        customerName: '',
        customerEmail: 'invalid-email',
      };

      await expect(agent.process(invalidRequest)).rejects.toThrow(IntakeValidationError);
    });

    it('should normalize 11-digit phone numbers', async () => {
      const request = {
        ...validRequest,
        customerPhone: '15125551234',
      };
      const result = await agent.process(request);
      expect(result.customer.phone).toBe('(512) 555-1234');
    });

    it('should fall back to general service type', async () => {
      const request = {
        ...validRequest,
        serviceType: 'unknown service xyz',
        jobDescription: 'Some random work needed',
      };
      const result = await agent.process(request);
      expect(result.normalizedServiceType).toBe('unknown-service-xyz');
    });
  });
});
