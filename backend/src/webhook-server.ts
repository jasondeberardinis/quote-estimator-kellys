/**
 * Webhook Server
 * Express server handling quote generation requests from n8n
 */

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { QuoteOrchestrator, createOrchestrator } from './orchestrator';
import { QuoteRequestSchema, PatioMaterialType } from './types';
import { getLogger } from './utils/logger';
import { getAppConfig, clientExists } from './config';
import { sitePhotoUpload, RequestWithFile, handleMulterError } from './middleware/upload';

const logger = getLogger().child({ component: 'WebhookServer' });

// Cache of orchestrators per client
const orchestratorCache = new Map<string, QuoteOrchestrator>();

/**
 * Get or create orchestrator for a client
 */
function getOrchestrator(clientId: string): QuoteOrchestrator {
  if (orchestratorCache.has(clientId)) {
    return orchestratorCache.get(clientId)!;
  }

  const orchestrator = createOrchestrator({ clientId });
  orchestratorCache.set(clientId, orchestrator);
  return orchestrator;
}

/**
 * Validate webhook secret
 */
function validateWebhookSecret(req: Request, res: Response, next: NextFunction): void {
  const config = getAppConfig();
  const secret = req.headers['x-webhook-secret'];

  if (!config.webhookSecret) {
    logger.warn('Webhook secret not configured, skipping validation');
    next();
    return;
  }

  if (secret !== config.webhookSecret) {
    logger.warn('Invalid webhook secret', {
      ip: req.ip,
      path: req.path,
    });
    res.status(401).json({
      success: false,
      error: 'Invalid webhook secret',
      code: 'UNAUTHORIZED',
    });
    return;
  }

  next();
}

/**
 * Extract and validate client ID
 */
function validateClientId(req: Request, res: Response, next: NextFunction): void {
  const clientId = req.headers['x-client-id'] as string;

  if (!clientId) {
    res.status(400).json({
      success: false,
      error: 'Missing X-Client-ID header',
      code: 'MISSING_CLIENT_ID',
    });
    return;
  }

  if (!clientExists(clientId)) {
    res.status(404).json({
      success: false,
      error: `Client not found: ${clientId}`,
      code: 'CLIENT_NOT_FOUND',
    });
    return;
  }

  // Attach to request for later use
  (req as Request & { clientId: string }).clientId = clientId;
  next();
}

/**
 * Request logging middleware
 */
function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const startTime = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - startTime;
    logger.info('Request completed', {
      method: req.method,
      path: req.path,
      status: res.statusCode,
      duration,
      clientId: (req as Request & { clientId?: string }).clientId,
    });
  });

  next();
}

/**
 * Error handling middleware
 */
function errorHandler(err: Error, req: Request, res: Response, _next: NextFunction): void {
  logger.error('Unhandled error', {
    error: err.message,
    stack: err.stack,
    path: req.path,
  });

  res.status(500).json({
    success: false,
    error: 'Internal server error',
    code: 'INTERNAL_ERROR',
  });
}

/**
 * Create and configure Express app
 */
export function createApp(): express.Application {
  const app = express();

  // CORS configuration - allow frontend requests
  const corsOptions = {
    origin: [
      'http://localhost:5173', // Vite dev server
      'http://localhost:5174', // Vite dev server (alternate port)
      'http://localhost:5175', // Vite dev server (alternate port)
      'http://localhost:5176', // Vite dev server (alternate port)
      'http://localhost:4173', // Vite preview
      'http://127.0.0.1:5173',
      'http://127.0.0.1:5174',
      'http://127.0.0.1:5175',
      'http://127.0.0.1:4173',
      // Add production domains as needed
    ],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Client-ID', 'X-Webhook-Secret', 'X-Webhook-Source'],
  };
  app.use(cors(corsOptions));

  // Middleware
  app.use(express.json({ limit: '1mb' }));
  app.use(requestLogger);

  // Health check (no auth required)
  app.get('/health', (_req, res) => {
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
    });
  });

  // API routes
  const apiRouter = express.Router();

  // Apply security middleware to API routes
  apiRouter.use(validateWebhookSecret);
  apiRouter.use(validateClientId);

  /**
   * POST /api/quote
   * Generate a new quote
   */
  apiRouter.post('/quote', async (req: Request & { clientId?: string }, res: Response) => {
    const clientId = req.clientId!;

    try {
      // Validate request body
      const parseResult = QuoteRequestSchema.safeParse({
        ...req.body,
        clientId,
        sourceWebhook: req.headers['x-webhook-source'] || 'api',
      });

      if (!parseResult.success) {
        res.status(400).json({
          success: false,
          error: 'Invalid request body',
          code: 'VALIDATION_ERROR',
          details: parseResult.error.flatten(),
        });
        return;
      }

      // Get orchestrator and generate quote
      const orchestrator = getOrchestrator(clientId);
      const result = await orchestrator.generateQuote(parseResult.data);

      if (result.success) {
        res.json({
          success: true,
          quote: result.quote,
          delivery: result.delivery,
          timing: result.timing,
        });
      } else {
        res.status(500).json({
          success: false,
          error: result.error,
          code: 'GENERATION_ERROR',
          timing: result.timing,
        });
      }
    } catch (error) {
      logger.error('Quote generation failed', { error, clientId });
      res.status(500).json({
        success: false,
        error: (error as Error).message,
        code: 'UNEXPECTED_ERROR',
      });
    }
  });

  /**
   * POST /api/quote-with-image
   * Generate a quote with an uploaded site photo for visualization
   */
  apiRouter.post('/quote-with-image', sitePhotoUpload, async (req: RequestWithFile & { clientId?: string }, res: Response) => {
    const clientId = req.clientId!;

    try {
      // Parse form data fields
      const formData = req.body;

      // Convert squareFootage to number if provided as string
      let squareFootage: number | undefined;
      if (formData.squareFootage) {
        squareFootage = parseFloat(formData.squareFootage);
        if (isNaN(squareFootage)) {
          squareFootage = undefined;
        }
      }

      // Parse patioMaterialType if provided
      let patioMaterialType: typeof PatioMaterialType._type | undefined;
      if (formData.patioMaterialType) {
        const validTypes = ['pavers', 'concrete', 'brick', 'natural-stone'];
        if (validTypes.includes(formData.patioMaterialType)) {
          patioMaterialType = formData.patioMaterialType as typeof PatioMaterialType._type;
        }
      }

      // Build request object with image buffer
      const requestData = {
        customerName: formData.customerName,
        customerEmail: formData.customerEmail,
        customerPhone: formData.customerPhone,
        customerAddress: formData.customerAddress,
        serviceType: formData.serviceType,
        jobDescription: formData.jobDescription,
        propertyType: formData.propertyType || 'residential',
        squareFootage,
        urgency: formData.urgency || 'standard',
        preferredDate: formData.preferredDate,
        specialRequests: formData.specialRequests,
        patioMaterialType,
        sitePhotoBuffer: req.file?.buffer,
        clientId,
        sourceWebhook: req.headers['x-webhook-source'] as string || 'api-with-image',
      };

      // Validate request body
      const parseResult = QuoteRequestSchema.safeParse(requestData);

      if (!parseResult.success) {
        res.status(400).json({
          success: false,
          error: 'Invalid request body',
          code: 'VALIDATION_ERROR',
          details: parseResult.error.flatten(),
        });
        return;
      }

      // Get orchestrator and generate quote
      const orchestrator = getOrchestrator(clientId);
      const result = await orchestrator.generateQuote(parseResult.data);

      if (result.success) {
        res.json({
          success: true,
          quote: result.quote,
          delivery: result.delivery,
          timing: result.timing,
          visualizationGenerated: !!result.visualization,
        });
      } else {
        res.status(500).json({
          success: false,
          error: result.error,
          code: 'GENERATION_ERROR',
          timing: result.timing,
        });
      }
    } catch (error) {
      // Check if it's a multer error
      if ((error as Error).name === 'MulterError' || (error as Error).name === 'MulterError') {
        const multerErr = handleMulterError(error as Error);
        res.status(400).json({
          success: false,
          error: multerErr.message,
          code: multerErr.code,
        });
        return;
      }

      logger.error('Quote generation with image failed', { error, clientId });
      res.status(500).json({
        success: false,
        error: (error as Error).message,
        code: 'UNEXPECTED_ERROR',
      });
    }
  });

  /**
   * GET /api/quote/:id
   * Get quote status (placeholder)
   */
  apiRouter.get('/quote/:id', async (req: Request & { clientId?: string }, res: Response) => {
    const { id } = req.params;
    // TODO: Implement quote lookup from Airtable
    res.json({
      success: true,
      message: `Quote ${id} status lookup not yet implemented`,
    });
  });

  /**
   * POST /api/quote/:id/resend
   * Resend quote email (placeholder)
   */
  apiRouter.post('/quote/:id/resend', async (req: Request & { clientId?: string }, res: Response) => {
    const { id } = req.params;
    // TODO: Implement email resend
    res.json({
      success: true,
      message: `Resend for quote ${id} not yet implemented`,
    });
  });

  // Mount API router
  app.use('/api', apiRouter);

  // Error handler
  app.use(errorHandler);

  return app;
}

/**
 * Start the server
 */
export function startServer(port?: number): void {
  const config = getAppConfig();
  const serverPort = port || config.port;
  const app = createApp();

  app.listen(serverPort, () => {
    logger.info(`Quote Estimator server listening on port ${serverPort}`);
    logger.info('Endpoints:');
    logger.info(`  GET  /health - Health check`);
    logger.info(`  POST /api/quote - Generate quote`);
    logger.info(`  POST /api/quote-with-image - Generate quote with site photo (multipart/form-data)`);
    logger.info(`  GET  /api/quote/:id - Get quote status`);
    logger.info(`  POST /api/quote/:id/resend - Resend quote email`);
  });
}
