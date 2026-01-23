/**
 * Test Setup
 * Vitest configuration and mocks
 */

import { vi, beforeAll, afterAll, beforeEach } from 'vitest';

// Mock environment variables
process.env['ANTHROPIC_API_KEY'] = 'test-api-key';
process.env['AIRTABLE_API_KEY'] = 'test-airtable-key';
process.env['AIRTABLE_BASE_ID'] = 'test-base-id';
process.env['RESEND_API_KEY'] = 'test-resend-key';
process.env['WEBHOOK_SECRET'] = 'test-webhook-secret';
process.env['LOG_LEVEL'] = 'error';

// Mock Anthropic SDK
vi.mock('@anthropic-ai/sdk', () => {
  return {
    default: vi.fn().mockImplementation(() => ({
      messages: {
        create: vi.fn().mockResolvedValue({
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                introduction: 'Thank you for your interest in our services.',
                scopeOfWork: 'We will complete the requested work professionally.',
                timeline: 'Work will be scheduled at your convenience.',
                warranty: 'All work is backed by our satisfaction guarantee.',
                termsAndConditions: 'Payment is due upon completion.',
              }),
            },
          ],
          usage: {
            input_tokens: 100,
            output_tokens: 200,
          },
          model: 'claude-sonnet-4-20250514',
          stop_reason: 'end_turn',
        }),
      },
    })),
  };
});

// Mock Airtable
vi.mock('airtable', () => {
  return {
    default: {
      configure: vi.fn(),
      base: vi.fn().mockReturnValue(
        vi.fn().mockReturnValue({
          create: vi.fn().mockResolvedValue({ id: 'rec123456' }),
          update: vi.fn().mockResolvedValue({ id: 'rec123456' }),
          find: vi.fn().mockResolvedValue({ id: 'rec123456', fields: {} }),
          select: vi.fn().mockReturnValue({
            all: vi.fn().mockResolvedValue([]),
          }),
        })
      ),
    },
  };
});

// Mock Resend
vi.mock('resend', () => {
  return {
    Resend: vi.fn().mockImplementation(() => ({
      emails: {
        send: vi.fn().mockResolvedValue({ data: { id: 'email-123' } }),
      },
    })),
  };
});

// Mock React-PDF
vi.mock('@react-pdf/renderer', () => {
  return {
    Document: vi.fn(),
    Page: vi.fn(),
    Text: vi.fn(),
    View: vi.fn(),
    StyleSheet: {
      create: vi.fn().mockReturnValue({}),
    },
    renderToBuffer: vi.fn().mockResolvedValue(Buffer.from('mock-pdf-content')),
    Font: {
      register: vi.fn(),
    },
  };
});

beforeAll(() => {
  // Global setup
});

afterAll(() => {
  // Global cleanup
});

beforeEach(() => {
  vi.clearAllMocks();
});
