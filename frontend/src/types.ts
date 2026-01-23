// Types for Quote Estimator Frontend

export type PropertyType = 'residential' | 'commercial';
export type Urgency = 'standard' | 'rush' | 'emergency';
export type PatioMaterialType = 'pavers' | 'concrete' | 'brick' | 'natural-stone';

export interface QuoteFormData {
  // Customer Info
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerAddress: string;

  // Job Details
  serviceType: string;
  jobDescription: string;
  propertyType: PropertyType;
  squareFootage?: number;
  urgency: Urgency;

  // Patio-specific fields
  patioMaterialType?: PatioMaterialType;
  sitePhoto?: File;

  // Preferences
  preferredDate?: string;
  specialRequests?: string;
}

export interface LineItem {
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
  category: 'labor' | 'materials' | 'equipment' | 'other';
}

export interface ProposalContent {
  introduction: string;
  scopeOfWork: string;
  timeline: string;
  warranty: string;
  termsAndConditions: string;
}

export interface CustomerInfo {
  name: string;
  email: string;
  phone: string;
  address: string;
}

export interface Quote {
  id: string;
  clientId: string;
  customer: CustomerInfo;
  lineItems: LineItem[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  proposalContent: ProposalContent;
  status: string;
  validUntil: string;
  createdAt: string;
  sentAt?: string;
  pdfUrl?: string;
}

export interface DeliveryInfo {
  quoteId: string;
  airtableRecordId: string;
  pdfUrl?: string;
  emailSent: boolean;
  emailId?: string;
  sentAt?: string;
}

export interface TimingInfo {
  total: number;
  intake?: number;
  calculator?: number;
  proposal?: number;
  delivery?: number;
}

export interface QuoteResponse {
  success: boolean;
  quote?: Quote;
  delivery?: DeliveryInfo;
  timing?: TimingInfo;
  error?: string;
  code?: string;
  details?: Record<string, unknown>;
}

// Available services for Kelly's Landscaping
export const SERVICES = [
  { id: 'patio-build-out', name: 'Patio Build Out', supportsVisualization: true },
  { id: 'lawn-maintenance', name: 'Lawn Maintenance' },
  { id: 'lawn-mowing', name: 'Lawn Mowing' },
  { id: 'tree-trimming', name: 'Tree Trimming' },
  { id: 'shrub-trimming', name: 'Shrub Trimming' },
  { id: 'mulching', name: 'Mulching' },
  { id: 'spring-cleanup', name: 'Spring Cleanup' },
  { id: 'fall-cleanup', name: 'Fall Cleanup' },
  { id: 'flower-bed-installation', name: 'Flower Bed Installation' },
  { id: 'irrigation-repair', name: 'Irrigation Repair' },
  { id: 'sod-installation', name: 'Sod Installation' },
] as const;

export type ServiceId = typeof SERVICES[number]['id'];

// Patio material options
export const PATIO_MATERIALS: { id: PatioMaterialType; name: string; description: string }[] = [
  { id: 'pavers', name: 'Concrete Pavers', description: 'Classic interlocking pavers - durable and versatile' },
  { id: 'concrete', name: 'Poured Concrete', description: 'Modern brushed concrete - clean and low maintenance' },
  { id: 'brick', name: 'Clay Brick', description: 'Traditional brick pavers - timeless elegance' },
  { id: 'natural-stone', name: 'Natural Flagstone', description: 'Premium natural stone - unique and luxurious' },
];

// Check if a service supports visualization
export function supportsVisualization(serviceId: string): boolean {
  const service = SERVICES.find(s => s.id === serviceId);
  return !!(service && 'supportsVisualization' in service && service.supportsVisualization);
}
