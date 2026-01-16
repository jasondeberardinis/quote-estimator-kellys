/**
 * Configuration loader for Quote Estimator
 * Handles loading client-specific configs and defaults
 */

import * as fs from 'fs';
import * as path from 'path';
import {
  ClientConfig,
  ClientConfigSchema,
  PricingRules,
  PricingRulesSchema,
  BrandingConfig,
  BrandingConfigSchema,
  ServiceCatalog,
  ServiceCatalogSchema
} from '../types';
import { getLogger } from '../utils/logger';

const logger = getLogger().child({ component: 'Config' });

// Default paths
const CLIENTS_DIR = path.join(process.cwd(), 'clients');
const DEFAULT_CONFIG_DIR = path.join(__dirname);

// Cache for loaded configs
const configCache = new Map<string, ClientConfig>();

/**
 * Load and parse a JSON file with Zod validation
 */
function loadJsonFile<T>(filePath: string, schema: { parse: (data: unknown) => T }): T {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Config file not found: ${filePath}`);
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  const data = JSON.parse(content);
  return schema.parse(data);
}

/**
 * Load default pricing rules
 */
export function loadDefaultPricingRules(): PricingRules {
  const defaultPath = path.join(DEFAULT_CONFIG_DIR, 'pricing-rules.json');
  return loadJsonFile(defaultPath, PricingRulesSchema);
}

/**
 * Load client-specific pricing rules
 */
export function loadClientPricing(clientId: string): PricingRules {
  const clientPath = path.join(CLIENTS_DIR, clientId, 'pricing.json');

  if (!fs.existsSync(clientPath)) {
    logger.warn(`No pricing config for client ${clientId}, using defaults`);
    return loadDefaultPricingRules();
  }

  return loadJsonFile(clientPath, PricingRulesSchema);
}

/**
 * Load client branding config
 */
export function loadClientBranding(clientId: string): BrandingConfig {
  const clientPath = path.join(CLIENTS_DIR, clientId, 'branding.json');

  if (!fs.existsSync(clientPath)) {
    throw new Error(`Branding config required for client ${clientId}`);
  }

  return loadJsonFile(clientPath, BrandingConfigSchema);
}

/**
 * Load client service catalog
 */
export function loadClientServices(clientId: string): ServiceCatalog {
  const clientPath = path.join(CLIENTS_DIR, clientId, 'services.json');

  if (!fs.existsSync(clientPath)) {
    logger.warn(`No services catalog for client ${clientId}, using empty catalog`);
    return { services: [] };
  }

  return loadJsonFile(clientPath, ServiceCatalogSchema);
}

/**
 * Load complete client configuration
 */
export function loadClientConfig(clientId: string, useCache = true): ClientConfig {
  // Check cache
  if (useCache && configCache.has(clientId)) {
    logger.debug(`Using cached config for client ${clientId}`);
    return configCache.get(clientId)!;
  }

  logger.info(`Loading config for client ${clientId}`);

  const config: ClientConfig = {
    pricing: loadClientPricing(clientId),
    branding: loadClientBranding(clientId),
    services: loadClientServices(clientId),
  };

  // Validate complete config
  ClientConfigSchema.parse(config);

  // Cache it
  configCache.set(clientId, config);

  return config;
}

/**
 * Clear config cache (useful for testing or hot-reloading)
 */
export function clearConfigCache(): void {
  configCache.clear();
  logger.debug('Config cache cleared');
}

/**
 * List available client IDs
 */
export function listClients(): string[] {
  if (!fs.existsSync(CLIENTS_DIR)) {
    return [];
  }

  return fs.readdirSync(CLIENTS_DIR).filter((name) => {
    const clientPath = path.join(CLIENTS_DIR, name);
    return fs.statSync(clientPath).isDirectory();
  });
}

/**
 * Check if a client exists
 */
export function clientExists(clientId: string): boolean {
  const clientPath = path.join(CLIENTS_DIR, clientId);
  return fs.existsSync(clientPath) && fs.statSync(clientPath).isDirectory();
}

/**
 * Get app configuration from environment
 */
export function getAppConfig() {
  return {
    port: parseInt(process.env['PORT'] || '3001', 10),
    webhookSecret: process.env['WEBHOOK_SECRET'] || '',
    anthropicApiKey: process.env['ANTHROPIC_API_KEY'] || '',
    airtableApiKey: process.env['AIRTABLE_API_KEY'] || '',
    airtableBaseId: process.env['AIRTABLE_BASE_ID'] || '',
    resendApiKey: process.env['RESEND_API_KEY'] || '',
    logLevel: process.env['LOG_LEVEL'] || 'info',
  };
}

/**
 * Validate required environment variables
 */
export function validateEnv(): { valid: boolean; missing: string[] } {
  const required = [
    'ANTHROPIC_API_KEY',
    'AIRTABLE_API_KEY',
    'AIRTABLE_BASE_ID',
    'WEBHOOK_SECRET',
  ];

  const missing = required.filter((key) => !process.env[key]);

  return {
    valid: missing.length === 0,
    missing,
  };
}
