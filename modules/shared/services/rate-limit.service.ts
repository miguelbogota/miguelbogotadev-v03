import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

/** Supported fixed-window units for application request limits. */
export type RateLimitWindow = `${number} ${'m' | 'h' | 'd'}`;

/** Input required to consume one rate-limit allowance. */
export type RateLimitInput = {
  /** Stable, privacy-safe identifier including its endpoint scope. */
  identifier: string;
  /** Requests allowed inside the window. */
  limit: number;
  /** Fixed window used to replenish the allowance. */
  window: RateLimitWindow;
};

/** Observable result of one rate-limit decision. */
export type RateLimitResult = {
  /** Whether the caller may continue. */
  allowed: boolean;
  /** Remaining requests in the active window. */
  remaining: number;
  /** Epoch timestamp at which the active window resets. */
  reset: number;
};

/** In-memory counter used by tests and local development. */
type MemoryCounter = {
  count: number;
  reset: number;
};

/** Converts a supported window into milliseconds. */
function getWindowMilliseconds(window: RateLimitWindow): number {
  const [amountText, unit] = window.split(' ');
  const amount = Number(amountText);
  const unitMilliseconds = unit === 'm' ? 60_000 : unit === 'h' ? 3_600_000 : 86_400_000;

  return amount * unitMilliseconds;
}

/** Provides distributed production limits with a deterministic local fallback. */
class RateLimitService {
  /** Local counters keyed by the complete rate-limit identity. */
  private readonly memoryCounters = new Map<string, MemoryCounter>();

  /** Lazily created Upstash limiters keyed by policy. */
  private readonly distributedLimiters = new Map<string, Ratelimit>();

  /** Shared Redis client when production credentials are available. */
  private readonly redis = this.createRedis();

  /**
   * Consumes one request from a fixed-window allowance.
   * Production fails closed when distributed storage is not configured.
   *
   * @param input - Identifier and policy for the request.
   * @returns The rate-limit decision and remaining allowance.
   */
  async consume(input: RateLimitInput): Promise<RateLimitResult> {
    if (this.redis) {
      const limiter = this.getDistributedLimiter(input);
      const result = await limiter.limit(input.identifier);

      return {
        allowed: result.success,
        remaining: result.remaining,
        reset: result.reset,
      };
    }

    if (process.env.NODE_ENV === 'production') {
      return { allowed: false, remaining: 0, reset: Date.now() + 60_000 };
    }

    return this.consumeFromMemory(input);
  }

  /** Clears local counters so tests can begin from a known state. */
  resetForTests(): void {
    this.memoryCounters.clear();
  }

  /** Creates a Redis client only when both required server secrets exist. */
  private createRedis(): Redis | null {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;

    if (!url || !token) {
      return null;
    }

    return new Redis({ url, token, enableTelemetry: false });
  }

  /** Returns one cached distributed limiter for a policy. */
  private getDistributedLimiter(input: RateLimitInput): Ratelimit {
    const key = `${input.limit}:${input.window}`;
    const existing = this.distributedLimiters.get(key);

    if (existing) {
      return existing;
    }

    const limiter = new Ratelimit({
      redis: this.redis as Redis,
      limiter: Ratelimit.fixedWindow(input.limit, input.window),
      prefix: `portfolio:rate-limit:${key}`,
      enableTelemetry: false,
    });

    this.distributedLimiters.set(key, limiter);

    return limiter;
  }

  /** Applies the same fixed-window contract without external infrastructure. */
  private consumeFromMemory(input: RateLimitInput): RateLimitResult {
    const now = Date.now();
    const key = `${input.identifier}:${input.limit}:${input.window}`;
    const current = this.memoryCounters.get(key);
    const counter =
      !current || current.reset <= now
        ? { count: 0, reset: now + getWindowMilliseconds(input.window) }
        : current;

    if (counter.count >= input.limit) {
      return { allowed: false, remaining: 0, reset: counter.reset };
    }

    counter.count += 1;
    this.memoryCounters.set(key, counter);

    return {
      allowed: true,
      remaining: input.limit - counter.count,
      reset: counter.reset,
    };
  }
}

/** Shared server-side rate-limit service. */
export const rateLimitService = new RateLimitService();
