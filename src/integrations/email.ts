/**
 * Email Integration
 * Sends quote emails using Gmail (Nodemailer) or Resend
 */

import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import { Quote, BrandingConfig } from '../types';
import { getLogger } from '../utils/logger';

const logger = getLogger().child({ integration: 'Email' });

interface SendQuoteEmailParams {
  to: string;
  customerName: string;
  quote: Quote;
  branding: BrandingConfig;
  pdfBuffer?: Buffer;
  visualizationBuffer?: Buffer;
  visualizationMimeType?: string;
}

interface EmailResult {
  id: string;
  success: boolean;
}

type EmailProvider = 'gmail' | 'resend' | 'none';

/**
 * Detect which email provider is configured
 */
function detectEmailProvider(): EmailProvider {
  if (process.env['GMAIL_USER'] && process.env['GMAIL_APP_PASSWORD']) {
    return 'gmail';
  }
  if (process.env['RESEND_API_KEY']) {
    return 'resend';
  }
  return 'none';
}

/**
 * Create Gmail transporter
 */
function createGmailTransporter() {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env['GMAIL_USER'],
      pass: process.env['GMAIL_APP_PASSWORD'],
    },
  });
}

/**
 * Send email via Gmail
 */
async function sendViaGmail(params: SendQuoteEmailParams): Promise<EmailResult> {
  const { to, customerName, quote, branding, pdfBuffer, visualizationBuffer, visualizationMimeType } = params;

  const transporter = createGmailTransporter();
  const subject = `Your Quote from ${branding.companyName} - #${quote.id.slice(0, 8).toUpperCase()}`;
  const hasVisualization = !!visualizationBuffer;
  const html = buildEmailHTML(customerName, quote, branding, hasVisualization);

  const attachments: nodemailer.SendMailOptions['attachments'] = [];

  // Add visualization as inline CID attachment
  if (visualizationBuffer) {
    const mimeType = visualizationMimeType || 'image/png';
    const extension = mimeType.includes('jpeg') || mimeType.includes('jpg') ? 'jpg' : 'png';
    attachments.push({
      filename: `visualization.${extension}`,
      content: visualizationBuffer,
      contentType: mimeType,
      cid: 'visualization-image',
    });
  }

  // Add PDF as attachment
  if (pdfBuffer) {
    attachments.push({
      filename: `quote-${quote.id.slice(0, 8)}.pdf`,
      content: pdfBuffer,
      contentType: 'application/pdf',
    });
  }

  const mailOptions: nodemailer.SendMailOptions = {
    from: `"${branding.companyName}" <${process.env['GMAIL_USER']}>`,
    to,
    subject,
    html,
    attachments: attachments.length > 0 ? attachments : undefined,
  };

  const result = await transporter.sendMail(mailOptions);
  logger.info('Email sent via Gmail', { messageId: result.messageId, hasVisualization });

  return {
    id: result.messageId || `gmail-${Date.now()}`,
    success: true,
  };
}

/**
 * Send email via Resend
 */
async function sendViaResend(params: SendQuoteEmailParams): Promise<EmailResult> {
  const { to, customerName, quote, branding, pdfBuffer, visualizationBuffer, visualizationMimeType } = params;

  const client = new Resend(process.env['RESEND_API_KEY']);
  const subject = `Your Quote from ${branding.companyName} - #${quote.id.slice(0, 8).toUpperCase()}`;
  const hasVisualization = !!visualizationBuffer;
  const html = buildEmailHTML(customerName, quote, branding, hasVisualization);

  const attachments: Array<{ filename: string; content: Buffer }> = [];

  // Add visualization (Resend embeds images via attachments)
  if (visualizationBuffer) {
    const mimeType = visualizationMimeType || 'image/png';
    const extension = mimeType.includes('jpeg') || mimeType.includes('jpg') ? 'jpg' : 'png';
    attachments.push({
      filename: `visualization.${extension}`,
      content: visualizationBuffer,
    });
  }

  // Add PDF
  if (pdfBuffer) {
    attachments.push({
      filename: `quote-${quote.id.slice(0, 8)}.pdf`,
      content: pdfBuffer,
    });
  }

  const result = await client.emails.send({
    from: `${branding.companyName} <${branding.contact.email}>`,
    to: [to],
    subject,
    html,
    attachments: attachments.length > 0 ? attachments : undefined,
  });

  if (result.error) {
    throw new Error(result.error.message);
  }

  logger.info('Email sent via Resend', { emailId: result.data?.id, hasVisualization });
  return { id: result.data?.id || '', success: true };
}

/**
 * Send quote email to customer
 */
export async function sendQuoteEmail(params: SendQuoteEmailParams): Promise<EmailResult> {
  const { to, quote } = params;

  logger.info('Sending quote email', { to, quoteId: quote.id });

  const provider = detectEmailProvider();

  try {
    switch (provider) {
      case 'gmail':
        logger.info('Using Gmail provider');
        return await sendViaGmail(params);

      case 'resend':
        logger.info('Using Resend provider');
        return await sendViaResend(params);

      case 'none':
      default:
        logger.warn('No email provider configured, returning mock result');
        logger.warn('Set GMAIL_USER + GMAIL_APP_PASSWORD or RESEND_API_KEY');
        return { id: `mock-${Date.now()}`, success: true };
    }
  } catch (error) {
    logger.error('Failed to send email', { error, to, provider });
    throw new EmailError('Failed to send quote email', error as Error);
  }
}

/**
 * Build email HTML content
 */
function buildEmailHTML(
  customerName: string,
  quote: Quote,
  branding: BrandingConfig,
  hasVisualization: boolean = false
): string {
  const formatCurrency = (amount: number) => `$${amount.toFixed(2)}`;
  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const lineItemsHTML = quote.lineItems
    .map(
      (item) => `
      <tr>
        <td style="padding: 12px; border-bottom: 1px solid #eee;">${item.description}</td>
        <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right;">${formatCurrency(item.total)}</td>
      </tr>
    `
    )
    .join('');

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your Quote from ${branding.companyName}</title>
</head>
<body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f5f5f5;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff;">
    <!-- Header -->
    <tr>
      <td style="padding: 30px; background-color: ${branding.colors.primary}; text-align: center;">
        <h1 style="color: #ffffff; margin: 0; font-size: 28px;">${branding.companyName}</h1>
        ${branding.tagline ? `<p style="color: rgba(255,255,255,0.8); margin: 10px 0 0 0;">${branding.tagline}</p>` : ''}
      </td>
    </tr>

    <!-- Content -->
    <tr>
      <td style="padding: 40px 30px;">
        <h2 style="color: #333; margin: 0 0 20px 0;">Hi ${customerName},</h2>

        <p style="color: #666; line-height: 1.6; margin: 0 0 20px 0;">
          ${quote.proposalContent.introduction}
        </p>

        ${hasVisualization ? `
        <!-- Project Visualization -->
        <table width="100%" cellpadding="0" cellspacing="0" style="margin: 30px 0;">
          <tr>
            <td style="text-align: center;">
              <h3 style="color: #333; margin: 0 0 15px 0; font-size: 18px;">Your Project Visualization</h3>
              <img src="cid:visualization-image" alt="AI-generated patio visualization" style="max-width: 100%; height: auto; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.1);" />
              <p style="color: #999; font-size: 11px; font-style: italic; margin: 15px 0 0 0;">
                AI-generated visualization - actual results may vary
              </p>
            </td>
          </tr>
        </table>
        ` : ''}

        <!-- Quote Summary Box -->
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f8f8f8; border-radius: 8px; margin: 30px 0;">
          <tr>
            <td style="padding: 25px;">
              <h3 style="color: #333; margin: 0 0 15px 0; font-size: 18px;">Quote Summary</h3>
              <p style="color: #666; margin: 0 0 5px 0;">Quote #: <strong>${quote.id.slice(0, 8).toUpperCase()}</strong></p>
              <p style="color: #666; margin: 0 0 5px 0;">Date: ${formatDate(quote.createdAt)}</p>
              <p style="color: #666; margin: 0;">Valid Until: ${formatDate(quote.validUntil)}</p>
            </td>
          </tr>
        </table>

        <!-- Line Items -->
        <table width="100%" cellpadding="0" cellspacing="0" style="margin: 30px 0;">
          <tr>
            <td style="padding: 12px; background-color: ${branding.colors.primary}; color: #fff; font-weight: bold;">Description</td>
            <td style="padding: 12px; background-color: ${branding.colors.primary}; color: #fff; font-weight: bold; text-align: right;">Amount</td>
          </tr>
          ${lineItemsHTML}
        </table>

        <!-- Totals -->
        <table width="100%" cellpadding="0" cellspacing="0" style="margin: 20px 0;">
          <tr>
            <td style="padding: 8px 0; text-align: right; color: #666;">Subtotal:</td>
            <td style="padding: 8px 0; text-align: right; width: 120px; color: #333;">${formatCurrency(quote.subtotal)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; text-align: right; color: #666;">Tax (${(quote.taxRate * 100).toFixed(1)}%):</td>
            <td style="padding: 8px 0; text-align: right; color: #333;">${formatCurrency(quote.taxAmount)}</td>
          </tr>
          <tr>
            <td style="padding: 15px 0 8px 0; text-align: right; font-weight: bold; font-size: 18px; color: #333; border-top: 2px solid #333;">Total:</td>
            <td style="padding: 15px 0 8px 0; text-align: right; font-weight: bold; font-size: 18px; color: ${branding.colors.primary}; border-top: 2px solid #333;">${formatCurrency(quote.total)}</td>
          </tr>
        </table>

        <!-- CTA Button -->
        <table width="100%" cellpadding="0" cellspacing="0" style="margin: 40px 0;">
          <tr>
            <td style="text-align: center;">
              <a href="mailto:${branding.contact.email}?subject=Re: Quote ${quote.id.slice(0, 8).toUpperCase()}"
                 style="display: inline-block; padding: 15px 40px; background-color: ${branding.colors.primary}; color: #ffffff; text-decoration: none; border-radius: 5px; font-weight: bold;">
                Accept Quote
              </a>
            </td>
          </tr>
        </table>

        <!-- Scope of Work -->
        <h3 style="color: #333; margin: 30px 0 15px 0;">Scope of Work</h3>
        <p style="color: #666; line-height: 1.6; margin: 0 0 20px 0;">
          ${quote.proposalContent.scopeOfWork}
        </p>

        <!-- Terms -->
        <h3 style="color: #333; margin: 30px 0 15px 0;">Terms & Conditions</h3>
        <p style="color: #666; line-height: 1.6; margin: 0 0 20px 0; font-size: 12px;">
          ${quote.proposalContent.termsAndConditions}
        </p>
      </td>
    </tr>

    <!-- Footer -->
    <tr>
      <td style="padding: 30px; background-color: #333; text-align: center;">
        <p style="color: #fff; margin: 0 0 10px 0; font-weight: bold;">${branding.companyName}</p>
        <p style="color: rgba(255,255,255,0.7); margin: 0 0 5px 0; font-size: 12px;">${branding.contact.address}</p>
        <p style="color: rgba(255,255,255,0.7); margin: 0 0 5px 0; font-size: 12px;">${branding.contact.phone} | ${branding.contact.email}</p>
        <p style="color: rgba(255,255,255,0.5); margin: 20px 0 0 0; font-size: 11px;">
          This quote is valid for 30 days from the date of issue.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

/**
 * Custom error for email operations
 */
export class EmailError extends Error {
  constructor(
    message: string,
    public originalError?: Error
  ) {
    super(message);
    this.name = 'EmailError';
  }
}
