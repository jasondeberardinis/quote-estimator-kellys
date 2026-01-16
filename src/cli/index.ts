#!/usr/bin/env node
/**
 * Quote Estimator CLI
 * Command-line interface for testing and managing quotes
 */

import 'dotenv/config';
import { Command } from 'commander';
import * as fs from 'fs';
import * as path from 'path';
import { createOrchestrator } from '../orchestrator';
import { listClients, clientExists, loadClientConfig } from '../config';
import { startServer } from '../webhook-server';

const program = new Command();

program
  .name('quote-estimator')
  .description('Multi-agent quote estimation automation for service businesses')
  .version('1.0.0');

/**
 * Generate command - Generate a quote from JSON input
 */
program
  .command('generate')
  .description('Generate a quote from a JSON file or inline data')
  .requiredOption('-c, --client <clientId>', 'Client ID (e.g., kellys-landscaping)')
  .option('-i, --input <file>', 'Input JSON file with quote request')
  .option('-d, --data <json>', 'Inline JSON data for quote request')
  .option('--skip-delivery', 'Skip Airtable, PDF, and email delivery')
  .option('--skip-email', 'Skip email sending')
  .option('--skip-pdf', 'Skip PDF generation')
  .option('-o, --output <file>', 'Output file for generated quote')
  .action(async (options) => {
    try {
      // Validate client
      if (!clientExists(options.client)) {
        console.error(`Error: Client '${options.client}' not found`);
        console.error('Available clients:', listClients().join(', ') || '(none)');
        process.exit(1);
      }

      // Get input data
      let inputData: unknown;
      if (options.input) {
        const inputPath = path.resolve(options.input);
        if (!fs.existsSync(inputPath)) {
          console.error(`Error: Input file not found: ${inputPath}`);
          process.exit(1);
        }
        inputData = JSON.parse(fs.readFileSync(inputPath, 'utf-8'));
      } else if (options.data) {
        inputData = JSON.parse(options.data);
      } else {
        console.error('Error: Either --input or --data is required');
        process.exit(1);
      }

      // Add clientId to input
      (inputData as Record<string, unknown>).clientId = options.client;

      console.log(`\nGenerating quote for client: ${options.client}`);
      console.log('---');

      // Create orchestrator
      const orchestrator = createOrchestrator({
        clientId: options.client,
        skipDelivery: options.skipDelivery,
        skipEmail: options.skipEmail,
        skipPdf: options.skipPdf,
      });

      // Generate quote
      const result = await orchestrator.generateQuote(inputData);

      if (result.success && result.quote) {
        console.log('\n✅ Quote generated successfully!\n');
        console.log('Quote Summary:');
        console.log(`  ID: ${result.quote.id}`);
        console.log(`  Customer: ${result.quote.customer.name}`);
        console.log(`  Email: ${result.quote.customer.email}`);
        console.log(`  Line Items: ${result.quote.lineItems.length}`);
        console.log(`  Subtotal: $${result.quote.subtotal.toFixed(2)}`);
        console.log(`  Tax: $${result.quote.taxAmount.toFixed(2)}`);
        console.log(`  Total: $${result.quote.total.toFixed(2)}`);
        console.log(`  Status: ${result.quote.status}`);

        if (result.delivery) {
          console.log('\nDelivery:');
          console.log(`  Airtable ID: ${result.delivery.airtableRecordId || 'N/A'}`);
          console.log(`  PDF URL: ${result.delivery.pdfUrl || 'N/A'}`);
          console.log(`  Email Sent: ${result.delivery.emailSent ? 'Yes' : 'No'}`);
        }

        if (result.timing) {
          console.log('\nTiming:');
          console.log(`  Intake: ${result.timing.intake}ms`);
          console.log(`  Calculation: ${result.timing.calculation}ms`);
          console.log(`  Proposal: ${result.timing.proposal}ms`);
          console.log(`  Delivery: ${result.timing.delivery}ms`);
          console.log(`  Total: ${result.timing.total}ms`);
        }

        // Save to output file if specified
        if (options.output) {
          const outputPath = path.resolve(options.output);
          fs.writeFileSync(outputPath, JSON.stringify(result, null, 2));
          console.log(`\nOutput saved to: ${outputPath}`);
        }
      } else {
        console.error('\n❌ Quote generation failed:', result.error);
        process.exit(1);
      }
    } catch (error) {
      console.error('Error:', (error as Error).message);
      process.exit(1);
    }
  });

/**
 * List clients command
 */
program
  .command('list-clients')
  .description('List all configured clients')
  .action(() => {
    const clients = listClients();
    if (clients.length === 0) {
      console.log('No clients configured.');
      console.log('Create a client by adding a directory in clients/{client-id}/');
    } else {
      console.log('Configured clients:\n');
      clients.forEach((clientId) => {
        try {
          const config = loadClientConfig(clientId);
          console.log(`  ${clientId}`);
          console.log(`    Company: ${config.branding.companyName}`);
          console.log(`    Services: ${config.services.services.length}`);
          console.log('');
        } catch (error) {
          console.log(`  ${clientId} (error loading config)`);
        }
      });
    }
  });

/**
 * Validate config command
 */
program
  .command('validate-config')
  .description('Validate a client configuration')
  .argument('<clientId>', 'Client ID to validate')
  .action((clientId) => {
    try {
      if (!clientExists(clientId)) {
        console.error(`Error: Client '${clientId}' not found`);
        process.exit(1);
      }

      console.log(`Validating configuration for: ${clientId}\n`);

      const config = loadClientConfig(clientId, false);

      console.log('✅ Pricing config valid');
      console.log(`   - Base labor rate: $${config.pricing.baseRates.labor.standard}/hr`);
      console.log(`   - Minimum charge: $${config.pricing.baseRates.minimumCharge}`);
      console.log(`   - Services defined: ${Object.keys(config.pricing.services).length}`);
      console.log(`   - Tax rate: ${(config.pricing.taxRate * 100).toFixed(2)}%`);

      console.log('\n✅ Branding config valid');
      console.log(`   - Company: ${config.branding.companyName}`);
      console.log(`   - Email: ${config.branding.contact.email}`);
      console.log(`   - Voice tone: ${config.branding.voiceTone.slice(0, 50)}...`);

      console.log('\n✅ Services catalog valid');
      console.log(`   - Services: ${config.services.services.length}`);
      config.services.services.forEach((s) => {
        console.log(`     - ${s.id}: ${s.name}`);
      });

      console.log('\n✅ All configurations valid!');
    } catch (error) {
      console.error('❌ Configuration validation failed:');
      console.error((error as Error).message);
      process.exit(1);
    }
  });

/**
 * Server command
 */
program
  .command('server')
  .description('Start the webhook server')
  .option('-p, --port <port>', 'Port to listen on', '3001')
  .action((options) => {
    const port = parseInt(options.port, 10);
    console.log(`Starting Quote Estimator server on port ${port}...`);
    startServer(port);
  });

/**
 * Sample command - Generate a sample quote request
 */
program
  .command('sample')
  .description('Generate a sample quote request JSON')
  .option('-o, --output <file>', 'Output file (default: stdout)')
  .action((options) => {
    const sample = {
      customerName: 'John Smith',
      customerEmail: 'john.smith@example.com',
      customerPhone: '512-555-1234',
      customerAddress: '456 Oak Street, Austin, TX 78702',
      serviceType: 'lawn-maintenance',
      jobDescription:
        'Weekly lawn maintenance for front and back yard. Approximately 5000 sq ft. Need mowing, edging, and blowing. Also interested in shrub trimming quarterly.',
      propertyType: 'residential',
      squareFootage: 5000,
      urgency: 'standard',
      preferredDate: '2024-01-15',
      specialRequests: 'Please avoid disturbing the flower beds near the front porch.',
    };

    const json = JSON.stringify(sample, null, 2);

    if (options.output) {
      fs.writeFileSync(options.output, json);
      console.log(`Sample saved to: ${options.output}`);
    } else {
      console.log(json);
    }
  });

// Parse and run
program.parse();
