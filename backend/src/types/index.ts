import { z } from 'zod';

// ============================================
// Enums
// ============================================

export const PropertyType = z.enum(['residential', 'commercial']);
export type PropertyType = z.infer<typeof PropertyType>;

export const Urgency = z.enum(['standard', 'rush', 'emergency']);
export type Urgency = z.infer<typeof Urgency>;

export const QuoteStatus = z.enum(['draft', 'sent', 'viewed', 'accepted', 'declined']);
export type QuoteStatus = z.infer<typeof QuoteStatus>;

export const LineItemCategory = z.enum(['labor', 'materials', 'equipment', 'other']);
export type LineItemCategory = z.infer<typeof LineItemCategory>;

export const PatioMaterialType = z.enum(['pavers', 'concrete', 'brick', 'natural-stone']);
export type PatioMaterialType = z.infer<typeof PatioMaterialType>;

// ============================================
// Customer Info
// ============================================

export const CustomerInfoSchema = z.object({
  name: z.string().min(1, 'Customer name is required'),
  email: z.string().email('Invalid email address'),
  phone: z.string().min(10, 'Phone number must be at least 10 digits'),
  address: z.string().min(1, 'Address is required'),
});
export type CustomerInfo = z.infer<typeof CustomerInfoSchema>;

// ============================================
// Quote Request (Input)
// ============================================

export const QuoteRequestSchema = z.object({
  // Customer Info
  customerName: z.string().min(1, 'Customer name is required'),
  customerEmail: z.string().email('Invalid email address'),
  customerPhone: z.string().min(10, 'Phone number must be at least 10 digits'),
  customerAddress: z.string().min(1, 'Address is required'),

  // Job Details
  serviceType: z.string().min(1, 'Service type is required'),
  jobDescription: z.string().min(10, 'Job description must be at least 10 characters'),
  propertyType: PropertyType,
  squareFootage: z.number().positive().optional(),
  urgency: Urgency.default('standard'),

  // Patio-specific fields
  patioMaterialType: PatioMaterialType.optional(),
  sitePhotoBuffer: z.instanceof(Buffer).optional(),

  // Preferences
  preferredDate: z.string().optional(),
  specialRequests: z.string().optional(),

  // Source
  clientId: z.string().min(1, 'Client ID is required'),
  sourceWebhook: z.string().optional(),
});
export type QuoteRequest = z.infer<typeof QuoteRequestSchema>;

// ============================================
// Line Item
// ============================================

export const LineItemSchema = z.object({
  description: z.string().min(1),
  quantity: z.number().positive(),
  unit: z.string().min(1),
  unitPrice: z.number().nonnegative(),
  total: z.number().nonnegative(),
  category: LineItemCategory,
});
export type LineItem = z.infer<typeof LineItemSchema>;

// ============================================
// Proposal Content
// ============================================

export const ProposalContentSchema = z.object({
  introduction: z.string().min(1),
  scopeOfWork: z.string().min(1),
  timeline: z.string().min(1),
  warranty: z.string().min(1),
  termsAndConditions: z.string().min(1),
});
export type ProposalContent = z.infer<typeof ProposalContentSchema>;

// ============================================
// Quote (Output)
// ============================================

export const QuoteSchema = z.object({
  id: z.string().uuid(),
  clientId: z.string().min(1),

  // Customer
  customer: CustomerInfoSchema,

  // Line Items
  lineItems: z.array(LineItemSchema),
  subtotal: z.number().nonnegative(),
  taxRate: z.number().min(0).max(1),
  taxAmount: z.number().nonnegative(),
  total: z.number().nonnegative(),

  // Proposal
  proposalContent: ProposalContentSchema,

  // Status
  status: QuoteStatus,
  validUntil: z.string(),

  // Metadata
  createdAt: z.string(),
  sentAt: z.string().optional(),
  pdfUrl: z.string().url().optional(),
  airtableRecordId: z.string().optional(),
});
export type Quote = z.infer<typeof QuoteSchema>;

// ============================================
// Client Configuration Types
// ============================================

export const LaborRatesSchema = z.object({
  standard: z.number().positive(),
  senior: z.number().positive(),
  emergency: z.number().positive(),
});
export type LaborRates = z.infer<typeof LaborRatesSchema>;

export const ServicePricingMaterialSchema = z.object({
  name: z.string(),
  unitCost: z.number().nonnegative(),
  unitsPerSqFt: z.number().nonnegative().optional(),
  perimeter: z.boolean().optional(),
  variants: z.record(z.string(), z.number()).optional(),
});
export type ServicePricingMaterial = z.infer<typeof ServicePricingMaterialSchema>;

export const ServicePricingSchema = z.object({
  basePrice: z.number().nonnegative(),
  perSqFtRate: z.number().nonnegative().optional(),
  minimumSqFt: z.number().positive().optional(),
  estimatedHours: z.number().positive().optional(),
  materials: z.array(ServicePricingMaterialSchema).optional(),
});
export type ServicePricing = z.infer<typeof ServicePricingSchema>;

export const PricingRulesSchema = z.object({
  baseRates: z.object({
    labor: LaborRatesSchema,
    minimumCharge: z.number().positive(),
  }),
  services: z.record(z.string(), ServicePricingSchema),
  markups: z.object({
    materials: z.number().positive(),
    rush: z.number().positive(),
    emergency: z.number().positive(),
  }),
  taxRate: z.number().min(0).max(1),
});
export type PricingRules = z.infer<typeof PricingRulesSchema>;

export const ContactInfoSchema = z.object({
  phone: z.string(),
  email: z.string().email(),
  address: z.string(),
  website: z.string().url().optional(),
});
export type ContactInfo = z.infer<typeof ContactInfoSchema>;

export const BrandColorsSchema = z.object({
  primary: z.string(),
  secondary: z.string(),
  accent: z.string().optional(),
});
export type BrandColors = z.infer<typeof BrandColorsSchema>;

export const BrandingConfigSchema = z.object({
  companyName: z.string().min(1),
  logo: z.string().url().optional(),
  colors: BrandColorsSchema,
  contact: ContactInfoSchema,
  voiceTone: z.string(),
  tagline: z.string().optional(),
});
export type BrandingConfig = z.infer<typeof BrandingConfigSchema>;

export const ServiceCatalogItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.string(),
  keywords: z.array(z.string()).optional(),
  supportsVisualization: z.boolean().optional(),
});
export type ServiceCatalogItem = z.infer<typeof ServiceCatalogItemSchema>;

export const ServiceCatalogSchema = z.object({
  services: z.array(ServiceCatalogItemSchema),
});
export type ServiceCatalog = z.infer<typeof ServiceCatalogSchema>;

export const ClientConfigSchema = z.object({
  pricing: PricingRulesSchema,
  branding: BrandingConfigSchema,
  services: ServiceCatalogSchema,
});
export type ClientConfig = z.infer<typeof ClientConfigSchema>;

// ============================================
// Agent Input/Output Types
// ============================================

// Intake Agent
export const IntakeResultSchema = z.object({
  customer: CustomerInfoSchema,
  serviceType: z.string(),
  normalizedServiceType: z.string(),
  jobDescription: z.string(),
  propertyType: PropertyType,
  squareFootage: z.number().positive().optional(),
  urgency: Urgency,
  preferredDate: z.string().optional(),
  specialRequests: z.string().optional(),
  extractedDetails: z.object({
    estimatedSize: z.string().optional(),
    complexity: z.enum(['simple', 'moderate', 'complex']).optional(),
    additionalServices: z.array(z.string()).optional(),
  }).optional(),
  // Patio-specific fields
  patioMaterialType: PatioMaterialType.optional(),
  sitePhotoBuffer: z.instanceof(Buffer).optional(),
});
export type IntakeResult = z.infer<typeof IntakeResultSchema>;

// Calculator Agent
export const CalculationResultSchema = z.object({
  lineItems: z.array(LineItemSchema),
  subtotal: z.number().nonnegative(),
  taxRate: z.number().min(0).max(1),
  taxAmount: z.number().nonnegative(),
  total: z.number().nonnegative(),
  appliedMarkups: z.object({
    urgency: z.number().optional(),
    materials: z.number().optional(),
  }).optional(),
  notes: z.array(z.string()).optional(),
});
export type CalculationResult = z.infer<typeof CalculationResultSchema>;

// Proposal Agent
export const ProposalResultSchema = z.object({
  proposalContent: ProposalContentSchema,
  generatedAt: z.string(),
  modelUsed: z.string().optional(),
  tokenUsage: z.object({
    input: z.number(),
    output: z.number(),
  }).optional(),
});
export type ProposalResult = z.infer<typeof ProposalResultSchema>;

// Visualization Agent
export const VisualizationResultSchema = z.object({
  imageBuffer: z.instanceof(Buffer),
  mimeType: z.string(),
  prompt: z.string(),
  generatedAt: z.string(),
});
export type VisualizationResult = z.infer<typeof VisualizationResultSchema>;

// Delivery Agent
export const DeliveryResultSchema = z.object({
  quoteId: z.string().uuid(),
  airtableRecordId: z.string(),
  pdfUrl: z.string().url().optional(),
  emailSent: z.boolean(),
  emailId: z.string().optional(),
  sentAt: z.string().optional(),
  errors: z.array(z.string()).optional(),
  visualizationIncluded: z.boolean().optional(),
});
export type DeliveryResult = z.infer<typeof DeliveryResultSchema>;

// ============================================
// API Response Types
// ============================================

export const ApiErrorSchema = z.object({
  error: z.string(),
  code: z.string(),
  details: z.record(z.string(), z.unknown()).optional(),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

export const ApiSuccessSchema = z.object({
  success: z.literal(true),
  data: z.unknown(),
});
export type ApiSuccess = z.infer<typeof ApiSuccessSchema>;

export const QuoteResponseSchema = z.object({
  success: z.boolean(),
  quote: QuoteSchema.optional(),
  error: z.string().optional(),
  errorCode: z.string().optional(),
});
export type QuoteResponse = z.infer<typeof QuoteResponseSchema>;

// ============================================
// Webhook Types
// ============================================

export const WebhookHeadersSchema = z.object({
  'x-client-id': z.string().min(1),
  'x-webhook-secret': z.string().min(1),
});
export type WebhookHeaders = z.infer<typeof WebhookHeadersSchema>;
