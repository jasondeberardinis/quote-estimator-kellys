# Quote Estimator Implementation Checklist

## Phase 1: Project Foundation

### 1.1 Project Setup
- [x] Create `package.json` with dependencies
- [x] Create `tsconfig.json` (copy from new-human-content)
- [x] Create `vitest.config.ts`
- [x] Create `.env.example`
- [x] Create `.gitignore`
- [ ] Install dependencies

### 1.2 Type Definitions (`src/types/index.ts`)
- [x] Define `QuoteRequest` schema (Zod + TypeScript)
- [x] Define `CustomerInfo` schema
- [x] Define `LineItem` schema
- [x] Define `Quote` schema
- [x] Define `QuoteStatus` enum
- [x] Define `ServiceType` enum
- [x] Define `PropertyType` enum
- [x] Define `Urgency` enum
- [x] Define `ClientConfig` type
- [x] Define `PricingRules` type
- [x] Define `BrandingConfig` type
- [x] Define agent input/output types
- [x] Export all types

### 1.3 Utilities (copy/adapt from new-human-content)
- [x] Create `src/utils/claude-client.ts`
  - [x] Anthropic SDK wrapper
  - [x] Retry logic with exponential backoff
  - [x] Token usage tracking
  - [x] Error handling
- [x] Create `src/utils/rate-limiter.ts`
  - [x] Requests per minute limiting
  - [x] Tokens per minute limiting
- [x] Create `src/utils/logger.ts`
  - [x] Structured logging
  - [x] Log levels (debug, info, warn, error)

### 1.4 Configuration System (`src/config/`)
- [x] Create `src/config/index.ts` - Config loader
- [x] Create `src/config/pricing-rules.json` - Default pricing
- [x] Create `src/config/email-templates.json` - Email configs
- [x] Implement client config loading from `clients/{clientId}/`
- [x] Validate configs with Zod on load

---

## Phase 2: Agent Pipeline

### 2.1 Intake Agent (`src/agents/intake-agent.ts`)
- [x] Parse incoming webhook JSON
- [x] Validate required fields with Zod
- [x] Normalize customer data (phone, address formatting)
- [x] Identify service type from description (AI-assisted if needed)
- [x] Extract job parameters (size, complexity, etc.)
- [x] Return structured `IntakeResult`
- [x] Handle validation errors gracefully
- [x] Write unit tests

### 2.2 Calculator Agent (`src/agents/calculator-agent.ts`)
- [x] Load client pricing rules
- [x] Calculate labor costs based on:
  - [x] Service type base rate
  - [x] Estimated hours
  - [x] Urgency multiplier
- [x] Calculate material costs based on:
  - [x] Service type materials
  - [x] Square footage (if applicable)
  - [x] Material markup
- [x] Generate line items array
- [x] Calculate subtotal
- [x] Apply tax rate
- [x] Calculate total
- [x] Apply minimum charge if below threshold
- [x] Handle special pricing rules
- [x] Return structured `CalculationResult`
- [x] Write unit tests

### 2.3 Proposal Agent (`src/agents/proposal-agent.ts`)
- [x] Load client branding config
- [x] Create Claude prompt for proposal generation
- [x] Generate introduction paragraph (personalized)
- [x] Generate scope of work (detailed)
- [x] Generate timeline/schedule
- [x] Generate warranty information
- [x] Generate terms and conditions
- [x] Apply brand voice/tone
- [x] Validate output length limits
- [x] Return structured `ProposalContent`
- [ ] Write unit tests

### 2.4 Delivery Agent (`src/agents/delivery-agent.ts`)
- [x] Orchestrate delivery pipeline:
  - [x] Create Airtable record first (get record ID)
  - [x] Generate PDF with record ID reference
  - [x] Upload PDF (to Airtable or cloud storage)
  - [x] Update Airtable with PDF URL
  - [x] Send email with PDF attachment
  - [x] Update Airtable with sent status
- [x] Handle partial failures (rollback logic)
- [x] Return `DeliveryResult` with all URLs/IDs
- [ ] Write unit tests

### 2.5 Orchestrator (`src/orchestrator.ts`)
- [x] Create `QuoteOrchestrator` class
- [x] Initialize with clientId
- [x] Load client configuration
- [x] Implement `generateQuote(request)` method
- [x] Pipeline: Intake → Calculator → Proposal → Delivery
- [x] Pass data between agents
- [x] Handle errors at each stage
- [x] Log progress and timing
- [x] Return complete `Quote` object
- [x] Write integration tests

---

## Phase 3: Integrations

### 3.1 Airtable Integration (`src/integrations/airtable.ts`)
- [x] Initialize Airtable client
- [x] Define table schema for Quotes table
- [x] Implement `createQuote(quote)` - Create new record
- [x] Implement `updateQuote(id, data)` - Update record
- [x] Implement `getQuote(id)` - Fetch record
- [x] Implement `listQuotes(clientId)` - List by client
- [x] Handle API errors
- [x] Add retry logic
- [ ] Write tests with mocks

### 3.2 PDF Generation (`src/integrations/pdf.ts`)
- [x] Set up React-PDF or pdfkit
- [x] Create PDF template (`src/templates/proposal-template.tsx`)
  - [x] Header with logo and company info
  - [x] Customer information section
  - [x] Quote details (number, date, valid until)
  - [x] Line items table
  - [x] Subtotal, tax, total
  - [x] Proposal content sections
  - [x] Footer with terms
- [x] Implement `generatePDF(quote, branding)` function
- [x] Return PDF buffer
- [ ] Implement `savePDF(buffer, filename)` to temp storage
- [ ] Test PDF generation with sample data

### 3.3 Email Integration (`src/integrations/email.ts`)
- [x] Set up Resend (or SendGrid) client
- [x] Create email template (`src/templates/email-template.ts`)
  - [x] Professional HTML layout
  - [x] Subject line template
  - [x] Body with key quote details
  - [x] Call-to-action button
  - [x] Footer with contact info
- [x] Implement `sendQuoteEmail(quote, pdfBuffer)` function
- [x] Attach PDF to email
- [x] Handle delivery errors
- [ ] Track email status (if possible)
- [ ] Write tests with mocks

---

## Phase 4: Webhook Server

### 4.1 Express Server (`src/webhook-server.ts`)
- [x] Set up Express app
- [x] Configure middleware:
  - [x] JSON body parser
  - [ ] CORS (if needed)
  - [x] Request logging
  - [x] Error handling middleware
- [x] Create health check endpoint (`GET /health`)

### 4.2 Quote Endpoint (`POST /api/quote`)
- [x] Validate `X-Client-ID` header
- [x] Validate `X-Webhook-Secret` header
- [x] Parse and validate request body
- [x] Call `QuoteOrchestrator.generateQuote()`
- [x] Return quote response (or error)
- [x] Handle timeouts gracefully

### 4.3 Additional Endpoints
- [x] `GET /api/quote/:id` - Get quote status (placeholder)
- [x] `POST /api/quote/:id/resend` - Resend email (placeholder)
- [x] `GET /api/health` - Health check

### 4.4 Server Entry Point (`src/index.ts`)
- [x] Load environment variables
- [x] Initialize server
- [x] Start listening on PORT

---

## Phase 5: Client Configuration

### 5.1 Example Client Setup
- [x] Create `clients/kellys-landscaping/` directory
- [x] Create `pricing.json` with landscaping services
  - [x] Lawn maintenance pricing
  - [x] Tree/shrub trimming
  - [x] Mulching
  - [x] Seasonal cleanup
  - [x] Labor rates
  - [x] Material markups
- [x] Create `branding.json`
  - [x] Company name, logo URL
  - [x] Brand colors
  - [x] Contact information
  - [x] Brand voice description
- [x] Create `services.json` - Service catalog

### 5.2 Multi-tenant Support
- [x] Client config validation on load
- [x] Graceful handling of missing configs
- [x] Default config fallbacks
- [ ] Config hot-reloading (optional)

---

## Phase 6: CLI & Testing

### 6.1 CLI (`src/cli/index.ts`)
- [x] Set up Commander.js
- [x] `generate` command - Generate quote from JSON file
- [ ] `test-agent` command - Test individual agents
- [x] `validate-config` command - Validate client config
- [x] `list-clients` command - Show configured clients
- [x] Add helpful output formatting

### 6.2 Test Setup
- [x] Create `tests/setup.ts` with mocks
- [x] Mock Anthropic API
- [x] Mock Airtable API
- [x] Mock email service
- [ ] Create test fixtures

### 6.3 Unit Tests
- [x] `tests/agents/intake-agent.test.ts`
- [x] `tests/agents/calculator-agent.test.ts`
- [ ] `tests/agents/proposal-agent.test.ts`
- [ ] `tests/agents/delivery-agent.test.ts`
- [ ] `tests/integrations/airtable.test.ts`
- [ ] `tests/integrations/pdf.test.ts`
- [ ] `tests/integrations/email.test.ts`

### 6.4 Integration Tests
- [x] `tests/orchestrator.test.ts` - Full pipeline test
- [ ] `tests/webhook.test.ts` - HTTP endpoint tests

---

## Phase 7: n8n Workflow

### 7.1 n8n Workflow Creation
- [ ] Create form trigger node (or webhook trigger)
- [ ] Add HTTP Request node to call quote-estimator
- [ ] Configure headers (X-Client-ID, X-Webhook-Secret)
- [ ] Add error handling branch
- [ ] Add Slack notification on success
- [ ] Add Slack notification on failure
- [ ] Test workflow end-to-end

### 7.2 Form Design (if using n8n forms)
- [ ] Customer name field
- [ ] Email field
- [ ] Phone field
- [ ] Address field
- [ ] Service type dropdown
- [ ] Job description textarea
- [ ] Property type radio
- [ ] Square footage (optional)
- [ ] Urgency selection
- [ ] Preferred date picker
- [ ] Special requests textarea

---

## Phase 8: Documentation & Deployment

### 8.1 Documentation
- [x] Update `claude.md` with final implementation details
- [ ] Create `README.md` with setup instructions
- [ ] Document API endpoints
- [x] Document environment variables
- [ ] Add inline code comments where needed

### 8.2 Deployment Preparation
- [ ] Create Dockerfile (optional)
- [ ] Create deployment script
- [ ] Set up production environment variables
- [ ] Configure logging for production
- [ ] Set up error monitoring (Sentry optional)

### 8.3 Final Testing
- [ ] Test with real Airtable base
- [ ] Test with real email sending
- [ ] Test PDF generation with real data
- [ ] Test n8n webhook integration
- [ ] Load test (optional)

---

## Completion Criteria

- [x] All Phase 1-6 core items completed
- [ ] All tests passing
- [ ] End-to-end flow working:
  1. Form submission triggers webhook
  2. Quote is calculated correctly
  3. PDF is generated with correct data
  4. Airtable record is created
  5. Email is sent to customer
- [x] Client (Kelly's Landscaping) configured
- [ ] Documentation is complete

---

## Notes

- Use existing patterns from `/apps/new-human-content/` for Claude integration
- Reference `/apps/slack-assistant/` for Airtable patterns
- Keep pricing logic in Calculator Agent pure (no AI) for predictability
- Use AI only for proposal content generation
- Prioritize reliability over features

---

## Time Tracking (Optional)

| Phase | Estimated | Actual |
|-------|-----------|--------|
| Phase 1 | - | Complete |
| Phase 2 | - | Complete |
| Phase 3 | - | Complete |
| Phase 4 | - | Complete |
| Phase 5 | - | Complete |
| Phase 6 | - | Complete |
| Phase 7 | - | Pending |
| Phase 8 | - | Partial |
| **Total** | - | - |
