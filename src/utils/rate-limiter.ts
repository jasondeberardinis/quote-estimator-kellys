/**
 * Rate Limiter for Claude API calls
 * Implements token bucket algorithm for request and token rate limiting
 */

interface RateLimiterConfig {
  requestsPerMinute: number;
  tokensPerMinute: number;
}

interface RateLimitState {
  requestTokens: number;
  apiTokens: number;
  lastRefill: number;
}

export class RateLimiter {
  private config: RateLimiterConfig;
  private state: RateLimitState;
  private queue: Array<{ resolve: () => void; tokens: number }> = [];
  private processing = false;

  constructor(config: RateLimiterConfig) {
    this.config = config;
    this.state = {
      requestTokens: config.requestsPerMinute,
      apiTokens: config.tokensPerMinute,
      lastRefill: Date.now(),
    };
  }

  /**
   * Refill tokens based on elapsed time
   */
  private refillTokens(): void {
    const now = Date.now();
    const elapsed = now - this.state.lastRefill;
    const minutesFraction = elapsed / 60000;

    this.state.requestTokens = Math.min(
      this.config.requestsPerMinute,
      this.state.requestTokens + this.config.requestsPerMinute * minutesFraction
    );

    this.state.apiTokens = Math.min(
      this.config.tokensPerMinute,
      this.state.apiTokens + this.config.tokensPerMinute * minutesFraction
    );

    this.state.lastRefill = now;
  }

  /**
   * Process queued requests
   */
  private async processQueue(): Promise<void> {
    if (this.processing || this.queue.length === 0) return;
    this.processing = true;

    while (this.queue.length > 0) {
      this.refillTokens();

      const next = this.queue[0];
      if (!next) break;

      if (this.state.requestTokens >= 1 && this.state.apiTokens >= next.tokens) {
        this.state.requestTokens -= 1;
        this.state.apiTokens -= next.tokens;
        this.queue.shift();
        next.resolve();
      } else {
        // Wait before trying again
        const waitTime = this.calculateWaitTime(next.tokens);
        await new Promise((resolve) => setTimeout(resolve, waitTime));
      }
    }

    this.processing = false;
  }

  /**
   * Calculate wait time based on token availability
   */
  private calculateWaitTime(requiredTokens: number): number {
    const requestWait =
      this.state.requestTokens < 1
        ? ((1 - this.state.requestTokens) / this.config.requestsPerMinute) * 60000
        : 0;

    const tokenWait =
      this.state.apiTokens < requiredTokens
        ? ((requiredTokens - this.state.apiTokens) / this.config.tokensPerMinute) * 60000
        : 0;

    return Math.max(requestWait, tokenWait, 100);
  }

  /**
   * Acquire permission to make an API call
   */
  async acquire(estimatedTokens: number = 1000): Promise<void> {
    return new Promise((resolve) => {
      this.queue.push({ resolve, tokens: estimatedTokens });
      this.processQueue();
    });
  }

  /**
   * Report actual tokens used (for more accurate rate limiting)
   */
  reportUsage(actualTokens: number, estimatedTokens: number): void {
    const diff = actualTokens - estimatedTokens;
    this.state.apiTokens -= diff;
  }

  /**
   * Get current rate limit status
   */
  getStatus(): { requestsRemaining: number; tokensRemaining: number } {
    this.refillTokens();
    return {
      requestsRemaining: Math.floor(this.state.requestTokens),
      tokensRemaining: Math.floor(this.state.apiTokens),
    };
  }

  /**
   * Reset rate limiter (useful for testing)
   */
  reset(): void {
    this.state = {
      requestTokens: this.config.requestsPerMinute,
      apiTokens: this.config.tokensPerMinute,
      lastRefill: Date.now(),
    };
    this.queue = [];
  }
}

// Default instance
let defaultRateLimiter: RateLimiter | null = null;

export function getDefaultRateLimiter(config?: RateLimiterConfig): RateLimiter {
  if (!defaultRateLimiter || config) {
    defaultRateLimiter = new RateLimiter(
      config || {
        requestsPerMinute: 60,
        tokensPerMinute: 100000,
      }
    );
  }
  return defaultRateLimiter;
}
