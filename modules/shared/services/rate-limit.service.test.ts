import { rateLimitService } from './rate-limit.service';

describe('rateLimitService', () => {
  beforeEach(() => {
    rateLimitService.resetForTests();
  });

  it('should reject a request after its configured limit is exhausted', async () => {
    await expect(
      rateLimitService.consume({ identifier: 'visitor-a', limit: 2, window: '1 m' }),
    ).resolves.toMatchObject({ allowed: true, remaining: 1 });
    await expect(
      rateLimitService.consume({ identifier: 'visitor-a', limit: 2, window: '1 m' }),
    ).resolves.toMatchObject({ allowed: true, remaining: 0 });

    await expect(
      rateLimitService.consume({ identifier: 'visitor-a', limit: 2, window: '1 m' }),
    ).resolves.toMatchObject({ allowed: false, remaining: 0 });
  });

  it('should keep limits independent by identifier', async () => {
    await rateLimitService.consume({ identifier: 'visitor-a', limit: 1, window: '1 d' });

    await expect(
      rateLimitService.consume({ identifier: 'visitor-b', limit: 1, window: '1 d' }),
    ).resolves.toMatchObject({ allowed: true });
  });
});
