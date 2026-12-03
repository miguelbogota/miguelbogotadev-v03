import { rateLimitService } from './rate-limit.service';
import { enforceRequestLimit, requestProtectionService } from './request-protection.service';

describe('requestProtectionService', () => {
  it('should accept only matching browser origins', () => {
    const trusted = new Request('https://miguelbogota.dev/api/chat', {
      headers: {
        Host: 'miguelbogota.dev',
        Origin: 'https://miguelbogota.dev',
        'Sec-Fetch-Site': 'same-origin',
      },
    });
    const foreign = new Request('https://miguelbogota.dev/api/chat', {
      headers: { Host: 'miguelbogota.dev', Origin: 'https://example.com' },
    });

    expect(requestProtectionService.isSameOrigin(trusted)).toBe(true);
    expect(requestProtectionService.isSameOrigin(foreign)).toBe(false);
  });

  it('should give separate browsers on the same address separate request identities', () => {
    const first = requestProtectionService.getRequestIdentity(
      new Request('https://miguelbogota.dev/api/chat', {
        headers: { 'x-forwarded-for': '192.0.2.1' },
      }),
    );
    const second = requestProtectionService.getRequestIdentity(
      new Request('https://miguelbogota.dev/api/chat', {
        headers: { 'x-forwarded-for': '192.0.2.1' },
      }),
    );

    expect(first.id).not.toBe(second.id);
    expect(first.cookie).toContain(`assistant_visitor=${first.id}`);
    expect(first.cookie).toContain('HttpOnly');
    expect(first.cookie).toContain('SameSite=Lax');
  });

  it('should reuse the request identity stored by the browser', () => {
    const existing = requestProtectionService.getRequestIdentity(
      new Request('https://miguelbogota.dev/api/chat', {
        headers: { cookie: 'theme=dark; assistant_visitor=983be860-b848-4f4d-89e6-1b531a9b3267' },
      }),
    );

    expect(existing.id).toBe('983be860-b848-4f4d-89e6-1b531a9b3267');
    expect(existing.cookie).toContain(`assistant_visitor=${existing.id}`);
  });

  it('should enforce a named endpoint policy without route-owned quota definitions', async () => {
    const consume = vi.spyOn(rateLimitService, 'consume').mockResolvedValue({
      allowed: false,
      remaining: 0,
      reset: Date.now() + 30_000,
    });
    const request = new Request('https://miguelbogota.dev/api/chat', {
      headers: { 'x-forwarded-for': '192.0.2.1' },
    });

    const response = await enforceRequestLimit(request, 'chat');

    expect(response?.status).toBe(429);
    expect(response?.headers.get('Retry-After')).toBe('30');
    expect(consume).toHaveBeenCalledTimes(1);
  });
});
