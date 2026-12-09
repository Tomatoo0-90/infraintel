import { afterEach, describe, expect, it, vi } from 'vitest';
import * as submitModule from '@/lib/incidents/submitIncident';
import { POST } from './route';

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
    expect(payload.error).toBe(
      'Unable to save incident report right now. Please try again later.'
    );
    expect(JSON.stringify(payload)).not.toContain('SENSITIVE_DB_URL');
    expect(JSON.stringify(payload)).not.toContain('postgres://');
    expect(JSON.stringify(payload)).not.toContain('at ');
    expect(consoleSpy).toHaveBeenCalledTimes(1);
  });
});
