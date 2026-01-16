/**
 * PDF Generation Integration
 * Generates professional PDF quotes using React-PDF
 */

import React from 'react';
import {
  Document,
  Page,
  Text,
  View,
  Image,
  StyleSheet,
  renderToBuffer,
} from '@react-pdf/renderer';
import { Quote, BrandingConfig } from '../types';
import { getLogger } from '../utils/logger';

const logger = getLogger().child({ integration: 'PDF' });

// Define styles
const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontSize: 11,
    fontFamily: 'Helvetica',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 30,
    paddingBottom: 20,
    borderBottomWidth: 2,
    borderBottomColor: '#333',
  },
  companyInfo: {
    flex: 1,
  },
  companyName: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  companyContact: {
    fontSize: 9,
    color: '#666',
    lineHeight: 1.4,
  },
  quoteInfo: {
    textAlign: 'right',
  },
  quoteTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  quoteDetail: {
    fontSize: 9,
    color: '#666',
    marginBottom: 3,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
    paddingBottom: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#ddd',
  },
  customerInfo: {
    backgroundColor: '#f8f8f8',
    padding: 15,
    borderRadius: 4,
  },
  customerName: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  customerDetail: {
    fontSize: 10,
    color: '#666',
    marginBottom: 2,
  },
  table: {
    width: '100%',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#333',
    color: '#fff',
    padding: 8,
    fontWeight: 'bold',
    fontSize: 10,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    padding: 8,
    fontSize: 10,
  },
  tableRowAlt: {
    backgroundColor: '#f8f8f8',
  },
  colDescription: { flex: 3 },
  colQty: { flex: 1, textAlign: 'center' },
  colUnit: { flex: 1, textAlign: 'center' },
  colPrice: { flex: 1, textAlign: 'right' },
  colTotal: { flex: 1, textAlign: 'right' },
  totalsSection: {
    marginTop: 20,
    alignItems: 'flex-end',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 5,
    fontSize: 11,
  },
  totalLabel: {
    width: 100,
    textAlign: 'right',
    paddingRight: 10,
  },
  totalValue: {
    width: 80,
    textAlign: 'right',
  },
  grandTotal: {
    fontWeight: 'bold',
    fontSize: 14,
    paddingTop: 10,
    borderTopWidth: 2,
    borderTopColor: '#333',
    marginTop: 5,
  },
  proposalSection: {
    marginTop: 20,
  },
  proposalText: {
    fontSize: 10,
    lineHeight: 1.5,
    color: '#444',
    marginBottom: 10,
  },
  visualizationSection: {
    marginTop: 30,
    marginBottom: 20,
    alignItems: 'center',
  },
  visualizationImage: {
    maxWidth: '100%',
    maxHeight: 300,
    objectFit: 'contain',
  },
  visualizationCaption: {
    fontSize: 9,
    color: '#666',
    fontStyle: 'italic',
    marginTop: 10,
    textAlign: 'center',
  },
  footer: {
    position: 'absolute',
    bottom: 30,
    left: 40,
    right: 40,
    textAlign: 'center',
    fontSize: 8,
    color: '#999',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
});

interface QuotePDFProps {
  quote: Quote;
  branding: BrandingConfig;
  visualizationBuffer?: Buffer;
}

/**
 * Convert buffer to base64 data URI for embedding in PDF
 */
function bufferToDataUri(buffer: Buffer, mimeType: string = 'image/png'): string {
  const base64 = buffer.toString('base64');
  return `data:${mimeType};base64,${base64}`;
}

/**
 * Quote PDF Document Component
 */
const QuotePDF: React.FC<QuotePDFProps> = ({ quote, branding, visualizationBuffer }) => {
  const formatCurrency = (amount: number) => `$${amount.toFixed(2)}`;
  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return React.createElement(
    Document,
    null,
    React.createElement(
      Page,
      { size: 'LETTER', style: styles.page },
      // Header
      React.createElement(
        View,
        { style: styles.header },
        React.createElement(
          View,
          { style: styles.companyInfo },
          React.createElement(Text, { style: styles.companyName }, branding.companyName),
          React.createElement(
            Text,
            { style: styles.companyContact },
            `${branding.contact.address}\n${branding.contact.phone}\n${branding.contact.email}`
          )
        ),
        React.createElement(
          View,
          { style: styles.quoteInfo },
          React.createElement(Text, { style: styles.quoteTitle }, 'QUOTE'),
          React.createElement(Text, { style: styles.quoteDetail }, `Quote #: ${quote.id.slice(0, 8).toUpperCase()}`),
          React.createElement(Text, { style: styles.quoteDetail }, `Date: ${formatDate(quote.createdAt)}`),
          React.createElement(Text, { style: styles.quoteDetail }, `Valid Until: ${formatDate(quote.validUntil)}`)
        )
      ),

      // Customer Info
      React.createElement(
        View,
        { style: styles.section },
        React.createElement(Text, { style: styles.sectionTitle }, 'BILL TO'),
        React.createElement(
          View,
          { style: styles.customerInfo },
          React.createElement(Text, { style: styles.customerName }, quote.customer.name),
          React.createElement(Text, { style: styles.customerDetail }, quote.customer.address),
          React.createElement(Text, { style: styles.customerDetail }, quote.customer.phone),
          React.createElement(Text, { style: styles.customerDetail }, quote.customer.email)
        )
      ),

      // Introduction
      React.createElement(
        View,
        { style: styles.section },
        React.createElement(Text, { style: styles.proposalText }, quote.proposalContent.introduction)
      ),

      // Visualization Section (if provided)
      ...(visualizationBuffer ? [
        React.createElement(
          View,
          { key: 'visualization', style: styles.visualizationSection },
          React.createElement(Text, { style: styles.sectionTitle }, 'PROJECT VISUALIZATION'),
          React.createElement(
            Image,
            {
              style: styles.visualizationImage,
              src: bufferToDataUri(visualizationBuffer, 'image/png'),
            }
          ),
          React.createElement(
            Text,
            { style: styles.visualizationCaption },
            'AI-generated visualization of your patio project - actual results may vary'
          )
        )
      ] : []),

      // Line Items Table
      React.createElement(
        View,
        { style: styles.section },
        React.createElement(Text, { style: styles.sectionTitle }, 'QUOTE DETAILS'),
        React.createElement(
          View,
          { style: styles.table },
          // Table Header
          React.createElement(
            View,
            { style: styles.tableHeader },
            React.createElement(Text, { style: styles.colDescription }, 'Description'),
            React.createElement(Text, { style: styles.colQty }, 'Qty'),
            React.createElement(Text, { style: styles.colUnit }, 'Unit'),
            React.createElement(Text, { style: styles.colPrice }, 'Price'),
            React.createElement(Text, { style: styles.colTotal }, 'Total')
          ),
          // Table Rows
          ...quote.lineItems.map((item, index) =>
            React.createElement(
              View,
              {
                key: index,
                style: [styles.tableRow, index % 2 === 1 ? styles.tableRowAlt : {}]
              },
              React.createElement(Text, { style: styles.colDescription }, item.description),
              React.createElement(Text, { style: styles.colQty }, item.quantity.toString()),
              React.createElement(Text, { style: styles.colUnit }, item.unit),
              React.createElement(Text, { style: styles.colPrice }, formatCurrency(item.unitPrice)),
              React.createElement(Text, { style: styles.colTotal }, formatCurrency(item.total))
            )
          )
        )
      ),

      // Totals
      React.createElement(
        View,
        { style: styles.totalsSection },
        React.createElement(
          View,
          { style: styles.totalRow },
          React.createElement(Text, { style: styles.totalLabel }, 'Subtotal:'),
          React.createElement(Text, { style: styles.totalValue }, formatCurrency(quote.subtotal))
        ),
        React.createElement(
          View,
          { style: styles.totalRow },
          React.createElement(Text, { style: styles.totalLabel }, `Tax (${(quote.taxRate * 100).toFixed(1)}%):`),
          React.createElement(Text, { style: styles.totalValue }, formatCurrency(quote.taxAmount))
        ),
        React.createElement(
          View,
          { style: [styles.totalRow, styles.grandTotal] },
          React.createElement(Text, { style: styles.totalLabel }, 'TOTAL:'),
          React.createElement(Text, { style: styles.totalValue }, formatCurrency(quote.total))
        )
      ),

      // Scope of Work
      React.createElement(
        View,
        { style: styles.proposalSection },
        React.createElement(Text, { style: styles.sectionTitle }, 'SCOPE OF WORK'),
        React.createElement(Text, { style: styles.proposalText }, quote.proposalContent.scopeOfWork)
      ),

      // Timeline
      React.createElement(
        View,
        { style: styles.proposalSection },
        React.createElement(Text, { style: styles.sectionTitle }, 'TIMELINE'),
        React.createElement(Text, { style: styles.proposalText }, quote.proposalContent.timeline)
      ),

      // Terms
      React.createElement(
        View,
        { style: styles.proposalSection },
        React.createElement(Text, { style: styles.sectionTitle }, 'TERMS & CONDITIONS'),
        React.createElement(Text, { style: styles.proposalText }, quote.proposalContent.termsAndConditions)
      ),

      // Footer
      React.createElement(
        View,
        { style: styles.footer },
        React.createElement(
          Text,
          null,
          `${branding.companyName} | ${branding.contact.phone} | ${branding.contact.email}`
        ),
        React.createElement(
          Text,
          null,
          'Thank you for your business!'
        )
      )
    )
  );
};

/**
 * Generate PDF buffer from quote
 */
export async function generateQuotePDF(
  quote: Quote,
  branding: BrandingConfig,
  visualizationBuffer?: Buffer
): Promise<Buffer> {
  logger.info('Generating PDF', { quoteId: quote.id, hasVisualization: !!visualizationBuffer });

  try {
    const document = React.createElement(QuotePDF, { quote, branding, visualizationBuffer }) as React.ReactElement;
    const buffer = await renderToBuffer(document as unknown as React.ReactElement);

    logger.info('PDF generated successfully', {
      quoteId: quote.id,
      size: buffer.length,
      hasVisualization: !!visualizationBuffer,
    });

    return buffer;
  } catch (error) {
    logger.error('PDF generation failed', { error, quoteId: quote.id });
    throw new PDFGenerationError(
      'Failed to generate PDF',
      error as Error
    );
  }
}

/**
 * Custom error for PDF generation
 */
export class PDFGenerationError extends Error {
  constructor(
    message: string,
    public originalError?: Error
  ) {
    super(message);
    this.name = 'PDFGenerationError';
  }
}
