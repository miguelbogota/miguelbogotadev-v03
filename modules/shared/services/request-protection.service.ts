import { createHash } from 'node:crypto';

import { rateLimitService, type RateLimitWindow } from './rate-limit.service';

/** One independently enforced request quota. */
export type RequestQuota = {
  /** Stable namespace for the quota. */
  scope: string;
  /** Requests allowed within the window. */
  limit: number;
  /** Fixed replenishment window. */
  window: RateLimitWindow;
  /** Optional identity; omitted identities apply globally. */
  identifier?: string;
};

/** Rejected request-limit result. */
export type RequestLimitRejection = {
  /** Seconds until the most restrictive rejected quota resets. */
  retryAfter: number;
};

/** Named request policies owned by the shared server boundary. */
export type RequestLimitPolicy = 'chat' | 'chat-history' | 'mcp' | 'project-content';

/** Optional identity and response details needed by a named request policy. */
export type RequestLimitOptions = {
  /** Protocol headers copied onto a rate-limit response. */
  headers?: HeadersInit;
};

/** Builds the complete quota list for one endpoint policy. */
function getPolicyQuotas(
  policy: RequestLimitPolicy,
  identity: string,
): RequestQuota[] {
  const apiQuota: RequestQuota = {
    scope: 'api',
    identifier: identity,
    limit: 120,
    window: '1 m',
  };

  switch (policy) {
    case 'chat':
      return [
        apiQuota,
        { scope: 'chat-minute', identifier: identity, limit: 2, window: '1 m' },
        { scope: 'chat-day', identifier: identity, limit: 5, window: '1 d' },
        { scope: 'chat-global-day', limit: 100, window: '1 d' },
        { scope: 'chat-global-month', limit: 2_000, window: '30 d' },
      ];

    case 'chat-history':
      return [apiQuota, { scope: 'chat-history', identifier: identity, limit: 20, window: '1 m' }];

    case 'mcp':
      return [
        apiQuota,
        { scope: 'mcp-minute', identifier: identity, limit: 30, window: '1 m' },
        { scope: 'mcp-day', identifier: identity, limit: 500, window: '1 d' },
        { scope: 'mcp-global-day', limit: 5_000, window: '1 d' },
      ];

    case 'project-content':
      return [
        apiQuota,
        { scope: 'project-content', identifier: identity, limit: 60, window: '1 m' },
      ];
  }
}

/** Returns the sanitized public message for a rejected request policy. */
function getPolicyMessage(policy: RequestLimitPolicy): string {
  switch (policy) {
    case 'chat':
      return 'The chat limit has been reached. Please try again later.';

    case 'chat-history':
      return 'Too many conversation requests. Please try again later.';

    case 'mcp':
      return 'MCP request limit reached.';

    case 'project-content':
      return 'Project content request limit reached.';
  }
}

/** Provides origin, pseudonymous request identity, and quota protections. */
class RequestProtectionService {
  /**
   * Checks that a browser mutation came from the same public origin.
   * This is a CSRF signal, not a substitute for rate limiting.
   *
   * @param request - Incoming browser request.
   * @returns Whether Origin and fetch metadata identify a same-origin request.
   */
  isSameOrigin(request: Request): boolean {
    const origin = request.headers.get('origin');
    const fetchSite = request.headers.get('sec-fetch-site');
    const forwardedHost = request.headers.get('x-forwarded-host');
    const host = forwardedHost ?? request.headers.get('host');

    if (!origin || !host) {
      return false;
    }

    try {
      return new URL(origin).host === host && (!fetchSite || fetchSite === 'same-origin');
    } catch {
      return false;
    }
  }

  /**
   * Produces a pseudonymous request identity without retaining the raw address.
   *
   * @param request - Incoming request containing proxy address headers.
   * @returns Salted address digest suitable for rate-limit keys.
   */
  getRequestIdentity(request: Request): string {
    const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    const address = forwarded || request.headers.get('x-real-ip') || 'unknown';
    const salt = this.getSecret('RATE_LIMIT_SALT');

    return createHash('sha256').update(`${salt}:${address}`).digest('hex');
  }

  /**
   * Consumes every quota and reports the first rejection without exposing identifiers.
   *
   * @param quotas - Endpoint, visitor, and global quotas to enforce together.
   * @returns `null` when all quotas allow the request, otherwise retry information.
   */
  async consume(quotas: RequestQuota[]): Promise<RequestLimitRejection | null> {
    for (const quota of quotas) {
      const identity = quota.identifier ?? 'global';
      const result = await rateLimitService.consume({
        identifier: `${quota.scope}:${identity}`,
        limit: quota.limit,
        window: quota.window,
      });

      if (!result.allowed) {
        return { retryAfter: Math.max(1, Math.ceil((result.reset - Date.now()) / 1000)) };
      }
    }

    return null;
  }

  /** Reads a required production secret while keeping local development friction low. */
  private getSecret(name: 'RATE_LIMIT_SALT'): string {
    const value = process.env[name];

    if (value) {
      return value;
    }

    if (process.env.NODE_ENV === 'production') {
      throw new Error(`${name} is required in production.`);
    }

    return `local-${name.toLowerCase()}`;
  }
}

/** Shared server-side request-protection service. */
export const requestProtectionService = new RequestProtectionService();

/**
 * Enforces one named request policy and creates its complete 429 response.
 *
 * @param request - Incoming endpoint request.
 * @param policy - Central policy to enforce.
 * @param options - Optional session identity and protocol headers.
 * @returns A rejection response, or `null` when the request may continue.
 */
export async function enforceRequestLimit(
  request: Request,
  policy: RequestLimitPolicy,
  options: RequestLimitOptions = {},
): Promise<Response | null> {
  if (process.env.NODE_ENV === 'development') {
    return null;
  }

  try {
    const identity = requestProtectionService.getRequestIdentity(request);
    const rejection = await requestProtectionService.consume(
      getPolicyQuotas(policy, identity),
    );

    if (!rejection) {
      return null;
    }

    return Response.json(
      { message: getPolicyMessage(policy) },
      {
        status: 429,
        headers: { ...options.headers, 'Retry-After': String(rejection.retryAfter) },
      },
    );
  } catch (error) {
    if (policy === 'project-content') {
      return null;
    }

    throw error;
  }
}
