/**
 * Claude API Client Wrapper
 * Handles API calls with retry logic, rate limiting, and response parsing
 */

import Anthropic from '@anthropic-ai/sdk';
import { RateLimiter, getDefaultRateLimiter } from './rate-limiter';
import { getLogger, Logger } from './logger';

// Custom error classes
export class RateLimitError extends Error {
  constructor(
    message: string,
    public retryAfter: number
  ) {
    super(message);
    this.name = 'RateLimitError';
  }
}

export class ClaudeApiError extends Error {
  constructor(
    message: string,
    public code: string,
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ClaudeApiError';
  }
}

interface ClaudeClientConfig {
  apiKey?: string;
  model?: string;
  maxTokens?: number;
  rateLimiter?: RateLimiter;
  maxRetries?: number;
  baseDelay?: number;
}

interface MessageOptions {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
}

interface ClaudeResponse {
  content: string;
  usage: {
    inputTokens: number;
    outputTokens: number;
  };
  model: string;
  stopReason: string | null;
}

const DEFAULT_MODEL = 'claude-sonnet-4-20250514';
const DEFAULT_MAX_TOKENS = 4096;

export class ClaudeClient {
  private client: Anthropic;
  private model: string;
  private maxTokens: number;
  private rateLimiter: RateLimiter;
  private maxRetries: number;
  private baseDelay: number;
  private logger: Logger;

  constructor(clientConfig: ClaudeClientConfig = {}) {
    const apiKey = clientConfig.apiKey || process.env['ANTHROPIC_API_KEY'];
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY is required');
    }

    this.client = new Anthropic({ apiKey });
    this.model = clientConfig.model || DEFAULT_MODEL;
    this.maxTokens = clientConfig.maxTokens || DEFAULT_MAX_TOKENS;
    this.rateLimiter =
      clientConfig.rateLimiter ||
      getDefaultRateLimiter({
        requestsPerMinute: 60,
        tokensPerMinute: 100000,
      });
    this.maxRetries = clientConfig.maxRetries ?? 3;
    this.baseDelay = clientConfig.baseDelay ?? 1000;
    this.logger = getLogger().child({ component: 'ClaudeClient' });
  }

  /**
   * Send a message to Claude with retry logic
   */
  async sendMessage(options: MessageOptions): Promise<ClaudeResponse> {
    const { systemPrompt, userPrompt, temperature = 0.7, maxTokens } = options;

    // Estimate tokens for rate limiting (rough estimate: 4 chars = 1 token)
    const estimatedInputTokens = Math.ceil(
      (systemPrompt.length + userPrompt.length) / 4
    );
    const estimatedOutputTokens = maxTokens || this.maxTokens;
    const estimatedTotalTokens = estimatedInputTokens + estimatedOutputTokens;

    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        this.logger.debug(`Attempt ${attempt + 1}/${this.maxRetries + 1}`, {
          estimatedTokens: estimatedTotalTokens,
        });

        // Acquire rate limit permission
        await this.rateLimiter.acquire(estimatedTotalTokens);

        const response = await this.client.messages.create({
          model: this.model,
          max_tokens: maxTokens || this.maxTokens,
          temperature,
          system: systemPrompt,
          messages: [
            {
              role: 'user',
              content: userPrompt,
            },
          ],
        });

        // Extract text content
        const textContent = response.content.find((c) => c.type === 'text');
        if (!textContent || textContent.type !== 'text') {
          throw new ClaudeApiError('No text content in response', 'EMPTY_RESPONSE');
        }

        // Report actual usage for better rate limiting
        const actualTokens =
          response.usage.input_tokens + response.usage.output_tokens;
        this.rateLimiter.reportUsage(actualTokens, estimatedTotalTokens);

        this.logger.debug('Request successful', {
          inputTokens: response.usage.input_tokens,
          outputTokens: response.usage.output_tokens,
        });

        return {
          content: textContent.text,
          usage: {
            inputTokens: response.usage.input_tokens,
            outputTokens: response.usage.output_tokens,
          },
          model: response.model,
          stopReason: response.stop_reason,
        };
      } catch (error) {
        lastError = error as Error;

        this.logger.warn(`Request failed on attempt ${attempt + 1}`, {
          error: (error as Error).message,
        });

        // Check if it's a rate limit error from Anthropic
        if (this.isRateLimitError(error)) {
          const retryAfter = this.extractRetryAfter(error);
          if (attempt < this.maxRetries) {
            const delay = retryAfter || this.calculateBackoff(attempt);
            this.logger.info(`Rate limited, waiting ${delay}ms`);
            await this.delay(delay);
            continue;
          }
          throw new RateLimitError('Rate limit exceeded', retryAfter || 60000);
        }

        // Check if it's a retryable error
        if (this.isRetryableError(error) && attempt < this.maxRetries) {
          const delay = this.calculateBackoff(attempt);
          this.logger.info(`Retryable error, waiting ${delay}ms`);
          await this.delay(delay);
          continue;
        }

        // Non-retryable error
        throw new ClaudeApiError(
          `Claude API error: ${(error as Error).message}`,
          'API_ERROR',
          { originalError: error }
        );
      }
    }

    throw new ClaudeApiError(
      `Failed after ${this.maxRetries + 1} attempts: ${lastError?.message}`,
      'MAX_RETRIES_EXCEEDED'
    );
  }

  /**
   * Calculate exponential backoff delay
   */
  private calculateBackoff(attempt: number): number {
    // Exponential backoff with jitter
    const exponentialDelay = this.baseDelay * Math.pow(2, attempt);
    const jitter = Math.random() * 1000;
    return Math.min(exponentialDelay + jitter, 60000);
  }

  /**
   * Check if error is a rate limit error
   */
  private isRateLimitError(error: unknown): boolean {
    if (error instanceof Error) {
      return (
        error.message.includes('rate_limit') ||
        error.message.includes('429') ||
        error.message.includes('Too Many Requests')
      );
    }
    return false;
  }

  /**
   * Check if error is retryable
   */
  private isRetryableError(error: unknown): boolean {
    if (error instanceof Error) {
      // Retry on temporary errors
      return (
        error.message.includes('500') ||
        error.message.includes('502') ||
        error.message.includes('503') ||
        error.message.includes('timeout') ||
        error.message.includes('ECONNRESET') ||
        error.message.includes('overloaded')
      );
    }
    return false;
  }

  /**
   * Extract retry-after value from error
   */
  private extractRetryAfter(error: unknown): number | null {
    if (error instanceof Error && 'headers' in error) {
      const headers = (error as { headers?: Record<string, string> }).headers;
      const retryAfter = headers?.['retry-after'];
      if (retryAfter) {
        return parseInt(retryAfter, 10) * 1000;
      }
    }
    return null;
  }

  /**
   * Delay execution
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Get rate limiter status
   */
  getRateLimitStatus(): { requestsRemaining: number; tokensRemaining: number } {
    return this.rateLimiter.getStatus();
  }

  /**
   * Get current model
   */
  getModel(): string {
    return this.model;
  }
}

// Export singleton instance
let defaultClient: ClaudeClient | null = null;

export function getClaudeClient(config?: ClaudeClientConfig): ClaudeClient {
  if (!defaultClient || config) {
    defaultClient = new ClaudeClient(config);
  }
  return defaultClient;
}

// For testing - allows mocking
export function createMockClaudeClient(mockResponse: ClaudeResponse): ClaudeClient {
  const client = new ClaudeClient({ apiKey: 'mock-key' });

  // Override sendMessage for testing
  client.sendMessage = async () => mockResponse;

  return client;
}
