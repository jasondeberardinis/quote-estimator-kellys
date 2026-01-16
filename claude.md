# Quote Estimator Automation

## Project Overview

The Quote Estimator is a multi-agent automation system that generates professional quotes/proposals for service businesses (landscaping, HVAC, plumbing, roofing, etc.). It integrates with n8n webhooks, Airtable, PDF generation, and email delivery.

## Architecture

### Multi-Agent Pipeline

```
Web Form → Webhook → Agent Pipeline → Outputs
                          │
                          ├── 1. Intake Agent (parse & validate)
                          ├── 2. Calculator Agent (pricing logic)
                          ├── 3. Proposal Agent (generate content)
                          └── 4. Delivery Agent (PDF + email)
                                    │
                                    ├── Airtable Record
                                    ├── PDF Proposal
                                    └── Email to Customer
```

### Agent Responsibilities

1. **Intake Agent**: Parses incoming webhook data, validates customer info, identifies service type, extracts job details
2. **Calculator Agent**: Applies pricing rules, calculates labor/materials/markup, generates line items with totals
3. **Proposal Agent**: Generates professional proposal content using Claude AI, matches client's brand voice
4. **Delivery Agent**: Creates PDF, stores in Airtable, sends email to customer

## Tech Stack

- **Runtime**: Node.js + TypeScript
- **AI**: Anthropic SDK (Claude)
- **Validation**: Zod schemas
- **PDF**: @react-pdf/renderer or pdfkit
- **Email**: Resend or SendGrid
- **CRM**: Airtable API
- **Webhooks**: Express.js + n8n integration
- **Testing**: Vitest

## Directory Structure

```
apps/quote-estimator/
├── src/
│   ├── agents/
│   │   ├── intake-agent.ts        # Parse webhook, validate input
│   │   ├── calculator-agent.ts    # Pricing calculations
│   │   ├── proposal-agent.ts      # AI-generated proposal content
│   │   └── delivery-agent.ts      # PDF + email + Airtable
│   ├── config/
│   │   ├── index.ts               # Config loader
│   │   ├── pricing-rules.json     # Base pricing configuration
│   │   └── email-templates.json   # Email template configs
│   ├── integrations/
│   │   ├── airtable.ts            # Airtable CRUD operations
│   │   ├── email.ts               # Email sending (Resend/SendGrid)
│   │   └── pdf.ts                 # PDF generation
│   ├── templates/
│   │   ├── proposal-template.tsx  # React-PDF template
│   │   └── email-template.ts      # Email HTML template
│   ├── types/
│   │   └── index.ts               # TypeScript types + Zod schemas
│   ├── utils/
│   │   ├── claude-client.ts       # Claude API wrapper (copy from new-human-content)
│   │   └── rate-limiter.ts        # Rate limiting (copy from new-human-content)
│   ├── cli/
│   │   └── index.ts               # CLI for testing
│   ├── orchestrator.ts            # Main pipeline orchestrator
│   ├── webhook-server.ts          # Express webhook handler
│   └── index.ts                   # Entry point
├── tests/
│   ├── agents/
│   ├── integrations/
│   └── setup.ts
├── clients/                       # Client-specific configs (gitignored)
│   └── example-client/
│       ├── pricing.json           # Client's pricing rules
│       ├── branding.json          # Logo, colors, contact info
│       └── services.json          # Service catalog
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── .env.example
└── claude.md                      # This file
```

## Data Models

### Quote Request (Input)

```typescript
interface QuoteRequest {
  // Customer Info
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerAddress: string;

  // Job Details
  serviceType: string;           // e.g., "lawn-maintenance", "hvac-repair"
  jobDescription: string;        // Free-form description
  propertyType: "residential" | "commercial";
  squareFootage?: number;
  urgency: "standard" | "rush" | "emergency";

  // Preferences
  preferredDate?: string;
  specialRequests?: string;

  // Source
  clientId: string;              // Which business client this quote is for
  sourceWebhook: string;         // n8n webhook identifier
}
```

### Quote Output

```typescript
interface Quote {
  id: string;
  clientId: string;

  // Customer
  customer: CustomerInfo;

  // Line Items
  lineItems: LineItem[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;

  // Proposal
  proposalContent: {
    introduction: string;
    scopeOfWork: string;
    timeline: string;
    warranty: string;
    termsAndConditions: string;
  };

  // Status
  status: "draft" | "sent" | "viewed" | "accepted" | "declined";
  validUntil: string;

  // Metadata
  createdAt: string;
  sentAt?: string;
  pdfUrl?: string;
  airtableRecordId?: string;
}

interface LineItem {
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
  category: "labor" | "materials" | "equipment" | "other";
}
```

## Client Configuration

Each client (your customers who use this system) has their own configuration:

### `clients/{clientId}/pricing.json`
```json
{
  "baseRates": {
    "labor": {
      "standard": 75,
      "senior": 95,
      "emergency": 150
    },
    "minimumCharge": 150
  },
  "services": {
    "lawn-maintenance": {
      "basePrice": 50,
      "perSqFtRate": 0.02,
      "minimumSqFt": 1000
    }
  },
  "markups": {
    "materials": 1.25,
    "rush": 1.5,
    "emergency": 2.0
  },
  "taxRate": 0.0825
}
```

### `clients/{clientId}/branding.json`
```json
{
  "companyName": "Kelly's Landscaping",
  "logo": "https://...",
  "colors": {
    "primary": "#2E7D32",
    "secondary": "#81C784"
  },
  "contact": {
    "phone": "555-123-4567",
    "email": "quotes@kellyslandscaping.com",
    "address": "123 Main St, Austin TX"
  },
  "voiceTone": "friendly, professional, local family business"
}
```

## n8n Integration

### Webhook Endpoint

The webhook server exposes a single endpoint that n8n calls:

```
POST /api/quote
Headers:
  X-Client-ID: {clientId}
  X-Webhook-Secret: {secret}
Body: QuoteRequest JSON
```

### n8n Workflow Pattern

1. **Trigger**: Form submission or manual trigger
2. **HTTP Request**: POST to quote-estimator webhook
3. **Wait**: For response with quote data
4. **Branch**: Based on success/failure
5. **Notify**: Slack notification on completion

## Environment Variables

```env
# API Keys
ANTHROPIC_API_KEY=sk-ant-...
AIRTABLE_API_KEY=pat...
AIRTABLE_BASE_ID=app...
RESEND_API_KEY=re_...

# Server
PORT=3001
WEBHOOK_SECRET=your-webhook-secret

# Optional
SENTRY_DSN=
LOG_LEVEL=info
```

## Implementation Phases

### Phase 1: Core Infrastructure
- [ ] Project setup (package.json, tsconfig, etc.)
- [ ] Type definitions and Zod schemas
- [ ] Claude client utility (copy from new-human-content)
- [ ] Basic orchestrator structure

### Phase 2: Agent Pipeline
- [ ] Intake Agent implementation
- [ ] Calculator Agent with pricing logic
- [ ] Proposal Agent with Claude integration
- [ ] Delivery Agent orchestration

### Phase 3: Integrations
- [ ] Airtable integration (quotes table)
- [ ] PDF generation with React-PDF
- [ ] Email sending with Resend

### Phase 4: Webhook Server
- [ ] Express server setup
- [ ] Webhook endpoint with authentication
- [ ] Error handling and logging

### Phase 5: Client Configuration
- [ ] Client config loader
- [ ] Example client setup (Kelly's Landscaping)
- [ ] Multi-tenant support

### Phase 6: Testing & Polish
- [ ] Unit tests for agents
- [ ] Integration tests for pipeline
- [ ] CLI for manual testing
- [ ] Documentation

## Usage Examples

### CLI Testing
```bash
# Generate a quote from JSON file
npx ts-node src/cli/index.ts generate --input sample-request.json --client kellys-landscaping

# Test specific agent
npx ts-node src/cli/index.ts test-agent calculator --input sample-job.json
```

### Programmatic Usage
```typescript
import { QuoteOrchestrator } from './orchestrator';

const orchestrator = new QuoteOrchestrator('kellys-landscaping');
const quote = await orchestrator.generateQuote(request);
```

## Error Handling

- All agents use try/catch with structured error responses
- Failed quotes are logged to Airtable with error details
- Slack notification on failures (via n8n)
- Retry logic for external API calls

## Security Considerations

- Webhook secret validation
- Rate limiting per client
- Input sanitization via Zod
- No PII in logs
- Encrypted PDF storage URLs

## Related Projects

- `/apps/new-human-content` - Multi-agent pattern reference
- `/apps/workflow-generator` - Agent pipeline inspiration
- `/apps/slack-assistant` - Airtable integration patterns
- `/packages/database` - Supabase schema (if needed)

## Commands

```bash
# Development
npm run dev          # Start webhook server with hot reload
npm run test         # Run tests
npm run test:watch   # Watch mode

# Production
npm run build        # Compile TypeScript
npm run start        # Start production server

# Utilities
npm run lint         # ESLint
npm run typecheck    # TypeScript check
```
