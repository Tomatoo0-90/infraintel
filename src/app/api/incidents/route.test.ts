import { afterEach, describe, expect, it, vi } from 'vitest';
import * as submitModule from '@/lib/incidents/submitIncident';
import { MAX_BODY_BYTES, POST } from './route';

describe('POST /api/incidents security & limits', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects incident descriptions over 5,000 characters with HTTP 400', async () => {
    const oversizedDescription = 'a'.repeat(5001);
    const request = new Request('http://localhost/api/incidents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rawDescription: oversizedDescription }),
    });

    const response = await POST(request);
    const payload = (await response.json()) as {
      ok: boolean;
      error: string;
      fieldErrors?: Record<string, string[]>;
    };

    expect(response.status).toBe(400);
    expect(payload.ok).toBe(false);
    expect(payload.error).toContain('5000');
  });

  it('logs internal errors server-side and returns a generic 500 message without stack traces', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(submitModule, 'handleSubmitIncident').mockRejectedValue(
      new Error('SENSITIVE_DB_URL=postgres://secret@internal:5432/prod')
    );

    const request = new Request('http://localhost/api/incidents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rawDescription: 'Water cooler on Block B second floor is not cooling.',
      }),
    });

    const response = await POST(request);
    const payload = (await response.json()) as { ok: boolean; error: string };

    expect(response.status).toBe(500);
    expect(payload.ok).toBe(false);
    expect(payload.error).toBe('Unable to save incident report right now. Please try again later.');
    expect(JSON.stringify(payload)).not.toContain('SENSITIVE_DB_URL');
    expect(JSON.stringify(payload)).not.toContain('postgres://');
    expect(JSON.stringify(payload)).not.toContain('at ');
    expect(consoleSpy).toHaveBeenCalledTimes(1);
  });

  it('rejects bodies larger than the byte limit with HTTP 413 before parsing', async () => {
    const spy = vi.spyOn(submitModule, 'handleSubmitIncident');
    const request = new Request('http://localhost/api/incidents', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'content-length': String(MAX_BODY_BYTES + 1),
        'x-forwarded-for': '198.51.100.20',
      },
      body: JSON.stringify({ rawDescription: 'x' }),
    });
    const response = await POST(request);
    expect(response.status).toBe(413);
    expect(spy).not.toHaveBeenCalled();
  });

  it('rate-limits a client after 10 reports per minute with HTTP 429 and Retry-After', async () => {
    vi.spyOn(submitModule, 'handleSubmitIncident').mockResolvedValue({
      ok: false,
      status: 400,
      error: 'invalid',
      fieldErrors: {},
    } as never);
    const send = () =>
      POST(
        new Request('http://localhost/api/incidents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.99' },
          body: JSON.stringify({ rawDescription: 'Water cooler not cooling on Block B.' }),
        })
      );
    for (let i = 0; i < 10; i += 1) {
      expect((await send()).status).not.toBe(429);
    }
    const blocked = await send();
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThan(0);
  });
});
