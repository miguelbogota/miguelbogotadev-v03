import { type NextRequest, NextResponse } from 'next/server';

import {
  enforceRequestLimit,
  type RequestLimitPolicy,
  requestProtectionService,
} from '@/modules/shared/server';

/** Sanitized fallback messages preserved from each protected route. */
const FAILURE_MESSAGES: Record<RequestLimitPolicy, string> = {
  chat: 'The assistant is unavailable right now. Please try again later.',
  'chat-history': 'Conversation is unavailable right now.',
  mcp: 'MCP is unavailable.',
};

/** Returns the quota policy for a protected API request. */
function getPolicy(request: NextRequest): RequestLimitPolicy | null {
  if (request.nextUrl.pathname === '/api/mcp') {
    return 'mcp';
  }

  if (request.method === 'GET') {
    return 'chat-history';
  }

  return request.method === 'POST' ? 'chat' : null;
}

/** Enforces API quotas before protected route handlers run. */
export async function proxy(request: NextRequest): Promise<Response> {
  const policy = getPolicy(request);

  if (!policy) {
    return NextResponse.next();
  }

  if (policy === 'chat' && !requestProtectionService.isSameOrigin(request)) {
    return Response.json({ message: 'Chat request rejected.' }, { status: 403 });
  }

  try {
    return (await enforceRequestLimit(request, policy)) ?? NextResponse.next();
  } catch {
    return Response.json({ message: FAILURE_MESSAGES[policy] }, { status: 503 });
  }
}

/** API routes protected by the shared request limiter. */
export const config = {
  matcher: ['/api/:path*'],
};
