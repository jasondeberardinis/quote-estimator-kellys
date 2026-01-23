# Quote Estimator - Kelly's Landscaping

A multi-agent automation system that generates professional quotes with AI-powered patio visualizations for landscaping services.

## Features

- **Multi-Agent Pipeline**: Intake → Calculator → Visualization → Proposal → Delivery
- **AI Patio Visualization**: Upload a photo of your yard and see an AI-generated preview of the finished patio
- **Dynamic Pricing**: Material variants (pavers, concrete, brick, natural stone) with automatic calculations
- **PDF Generation**: Professional quotes with embedded visualization images
- **Email Delivery**: Automated quote delivery with inline images
- **Airtable Integration**: CRM storage for quotes and customer data

## Services Supported

- Lawn Maintenance
- Tree Trimming
- Landscape Design
- Irrigation Installation
- **Patio Build Out** (with AI visualization)

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your API keys:

```env
# Required
ANTHROPIC_API_KEY=sk-ant-...      # For proposal generation
GEMINI_API_KEY=...                 # For patio visualization

# Optional
AIRTABLE_API_KEY=pat...
AIRTABLE_BASE_ID=app...
RESEND_API_KEY=re_...
GMAIL_USER=your-email@gmail.com
GMAIL_CLIENT_ID=...
GMAIL_CLIENT_SECRET=...
GMAIL_REFRESH_TOKEN=...
```

### 3. Start the Server

```bash
npm run dev
```

Server runs on `http://localhost:3001`

## API Endpoints

### Health Check
```
GET /health
```

### Generate Quote
```bash
POST /api/quote
Headers:
  X-Client-ID: kellys-landscaping
  X-Webhook-Secret: your-secret (optional)

Body:
{
  "customerName": "John Smith",
  "customerEmail": "john@example.com",
  "customerPhone": "512-555-1234",
  "customerAddress": "123 Oak Lane, Austin TX",
  "serviceType": "lawn-maintenance",
  "jobDescription": "Weekly lawn care for front and back yard",
  "propertyType": "residential",
  "squareFootage": 5000,
  "urgency": "standard"
}
```

### Generate Quote with Image (Patio)
```bash
POST /api/quote-with-image
Headers:
  X-Client-ID: kellys-landscaping
Content-Type: multipart/form-data

Form Fields:
  - customerName
  - customerEmail
  - customerPhone
  - customerAddress
  - serviceType: "patio-build-out"
  - jobDescription: "15x12 paver patio in backyard"
  - squareFootage: 180
  - patioMaterialType: "pavers" | "concrete" | "brick" | "natural-stone"
  - sitePhoto: <image file>
```

## Patio Pricing

| Material | Cost/sq ft |
|----------|------------|
| Pavers | $4.50 |
| Concrete | $6.00 |
| Brick | $8.00 |
| Natural Stone | $12.00 |

Additional costs included:
- Excavation & Grading
- Gravel Base (4-inch)
- Polymeric Sand
- Edge Restraints

## Project Structure

```
├── src/
│   ├── agents/
│   │   ├── intake-agent.ts       # Parse and validate requests
│   │   ├── calculator-agent.ts   # Pricing calculations
│   │   ├── proposal-agent.ts     # AI-generated content
│   │   ├── visualization-agent.ts # AI patio image generation
│   │   └── delivery-agent.ts     # PDF + email delivery
│   ├── integrations/
│   │   ├── airtable.ts           # CRM integration
│   │   ├── email.ts              # Gmail/Resend
│   │   ├── pdf.ts                # React-PDF generation
│   │   └── gemini-image.ts       # Google Gemini API
│   ├── middleware/
│   │   └── upload.ts             # Multer for image uploads
│   ├── orchestrator.ts           # Pipeline coordinator
│   └── webhook-server.ts         # Express server
├── clients/
│   └── kellys-landscaping/
│       ├── branding.json         # Company info
│       ├── pricing.json          # Service pricing
│       └── services.json         # Service catalog
└── tests/
```

## CLI Usage

```bash
# Generate a quote from JSON file
npx ts-node src/cli/index.ts generate -i sample-request.json -c kellys-landscaping

# Test a specific agent
npx ts-node src/cli/index.ts test-agent calculator -i sample-request.json
```

## Testing

```bash
npm test
```

## Frontend

A React frontend is available at `/apps/quote-estimator-frontend` for testing the API with a web form.

## Environment Variables Reference

| Variable | Required | Description |
|----------|----------|-------------|
| `ANTHROPIC_API_KEY` | Yes | Claude API for proposals |
| `GEMINI_API_KEY` | Yes* | Google Gemini for visualization |
| `AIRTABLE_API_KEY` | No | Airtable CRM integration |
| `AIRTABLE_BASE_ID` | No | Airtable base ID |
| `RESEND_API_KEY` | No | Resend email service |
| `GMAIL_USER` | No | Gmail sender address |
| `GMAIL_CLIENT_ID` | No | Gmail OAuth client ID |
| `GMAIL_CLIENT_SECRET` | No | Gmail OAuth client secret |
| `GMAIL_REFRESH_TOKEN` | No | Gmail OAuth refresh token |
| `PORT` | No | Server port (default: 3001) |
| `WEBHOOK_SECRET` | No | Webhook authentication |

*Required for patio visualization feature

## License

Private - Kelly's Landscaping
