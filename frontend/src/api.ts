// API client for Quote Estimator Backend

import { QuoteFormData, QuoteResponse, supportsVisualization } from './types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
const CLIENT_ID = import.meta.env.VITE_CLIENT_ID || 'kellys-landscaping';
const WEBHOOK_SECRET = import.meta.env.VITE_WEBHOOK_SECRET || '';

export async function submitQuote(formData: QuoteFormData): Promise<QuoteResponse> {
  // Check if this is a service that supports visualization and has an image
  const hasImage = formData.sitePhoto && supportsVisualization(formData.serviceType);

  if (hasImage) {
    return submitQuoteWithImage(formData);
  }

  // Standard JSON submission for services without visualization
  const { sitePhoto, patioMaterialType, ...jsonData } = formData;

  const response = await fetch(`${API_BASE_URL}/api/quote`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Client-ID': CLIENT_ID,
      'X-Webhook-Secret': WEBHOOK_SECRET,
      'X-Webhook-Source': 'quote-estimator-frontend',
    },
    body: JSON.stringify(jsonData),
  });

  const data = await response.json();

  if (!response.ok) {
    return {
      success: false,
      error: data.error || 'Failed to generate quote',
      code: data.code || 'UNKNOWN_ERROR',
      details: data.details,
    };
  }

  return data as QuoteResponse;
}

/**
 * Submit quote with image using multipart/form-data
 */
async function submitQuoteWithImage(formData: QuoteFormData): Promise<QuoteResponse> {
  const multipartData = new FormData();

  // Add all form fields
  multipartData.append('customerName', formData.customerName);
  multipartData.append('customerEmail', formData.customerEmail);
  multipartData.append('customerPhone', formData.customerPhone);
  multipartData.append('customerAddress', formData.customerAddress);
  multipartData.append('serviceType', formData.serviceType);
  multipartData.append('jobDescription', formData.jobDescription);
  multipartData.append('propertyType', formData.propertyType);
  multipartData.append('urgency', formData.urgency);

  if (formData.squareFootage) {
    multipartData.append('squareFootage', formData.squareFootage.toString());
  }
  if (formData.preferredDate) {
    multipartData.append('preferredDate', formData.preferredDate);
  }
  if (formData.specialRequests) {
    multipartData.append('specialRequests', formData.specialRequests);
  }
  if (formData.patioMaterialType) {
    multipartData.append('patioMaterialType', formData.patioMaterialType);
  }

  // Add the site photo
  if (formData.sitePhoto) {
    multipartData.append('sitePhoto', formData.sitePhoto);
  }

  const response = await fetch(`${API_BASE_URL}/api/quote-with-image`, {
    method: 'POST',
    headers: {
      'X-Client-ID': CLIENT_ID,
      'X-Webhook-Secret': WEBHOOK_SECRET,
      'X-Webhook-Source': 'quote-estimator-frontend',
    },
    body: multipartData,
  });

  const data = await response.json();

  if (!response.ok) {
    return {
      success: false,
      error: data.error || 'Failed to generate quote',
      code: data.code || 'UNKNOWN_ERROR',
      details: data.details,
    };
  }

  return data as QuoteResponse;
}

export async function checkHealth(): Promise<{ status: string; timestamp: string }> {
  const response = await fetch(`${API_BASE_URL}/health`);
  return response.json();
}
