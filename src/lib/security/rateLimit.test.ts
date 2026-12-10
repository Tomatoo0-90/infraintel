import { describe, expect, it } from 'vitest';
import { clientKey, createRateLimiter } from './rateLimit';

describe('createRateLimiter', () => {
  it('allows up to the limit, then blocks with a retry time', () => {
    let t = 0;
    const limiter = createRateLimiter({ limit: 3, windowMs: 60_000 }, () => t);
    expect(limiter.check('ip').remaining).toBe(2);
    expect(limiter.check('ip').remaining).toBe(1);
    expect(limiter.check('ip').allowed).toBe(true);

    t = 15_000;
    const blocked = limiter.check('ip');
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(45);
  });

  it('resets after the window and tracks clients separately', () => {
    let t = 0;
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 }, () => t);
    expect(limiter.check('a').allowed).toBe(true);
    expect(limiter.check('a').allowed).toBe(false);
    expect(limiter.check('b').allowed).toBe(true);
    t = 1000;
    expect(limiter.check('a').allowed).toBe(true);
  });
});

describe('clientKey', () => {
  it('uses the first forwarded address, then x-real-ip, then a fallback', () => {
    expect(clientKey(new Headers({ 'x-forwarded-for': '203.0.113.5, 10.0.0.1' }))).toBe('203.0.113.5');
    expect(clientKey(new Headers({ 'x-real-ip': '198.51.100.7' }))).toBe('198.51.100.7');
    expect(clientKey(new Headers())).toBe('anonymous');
  });
});
