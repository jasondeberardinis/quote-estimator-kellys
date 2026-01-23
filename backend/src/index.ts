/**
 * Quote Estimator - Entry Point
 * Multi-agent quote estimation automation for service businesses
 */

import 'dotenv/config';
import { startServer } from './webhook-server';
import { validateEnv, getAppConfig } from './config';
import { getLogger } from './utils/logger';

const logger = getLogger().child({ component: 'Main' });

// Export main components for programmatic use
export { QuoteOrchestrator, createOrchestrator } from './orchestrator';
export { createApp, startServer } from './webhook-server';
export * from './types';
export * from './config';

// Start server if run directly
if (require.main === module) {
  logger.info('Starting Quote Estimator');

  // Validate environment
  const envValidation = validateEnv();
  if (!envValidation.valid) {
    logger.warn('Missing environment variables', { missing: envValidation.missing });
    logger.warn('Some features may not work correctly');
  }

  const config = getAppConfig();
  logger.info('Configuration loaded', {
    port: config.port,
    logLevel: config.logLevel,
    hasAirtable: !!config.airtableApiKey,
    hasResend: !!config.resendApiKey,
  });

  startServer();
}
