import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  extractIncidentWithGemini,
  incidentReportInputSchema,
  parseAndValidateGeminiOutput,
} from './extractIncident';
import { handleSubmitIncident } from '@/lib/incidents/submitIncident';
import { createDemoSeed } from '@/lib/db/demoSeed';

describe('incidentReportInputSchema', () => {
  it('rejects empty or too-short incident descriptions', () => {
    const empty = incidentReportInputSchema.safeParse({ rawDescription: '' });
    expect(empty.success).toBe(false);

    const tooShort = incidentReportInputSchema.safeParse({ rawDescription: 'broken' });
    expect(tooShort.success).toBe(false);
  });

  it('accepts valid incident input', () => {
    const valid = incidentReportInputSchema.safeParse({
      rawDescription: 'Block B Floor 2 water cooler stopped chilling water.',
      reporterName: 'Demo Ops',
    });
    expect(valid.success).toBe(true);
  });
});

describe('Gemini output validation and fallback', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('validates properly structured Gemini JSON output (including fenced JSON)', () => {
    const parsed = parseAndValidateGeminiOutput(
      '```json\n{"summary":"Water cooler not cooling","building":"Block B","floor":"Floor 2","assetType":"water_cooler","issueCategory":"cooling","severity":"high"}\n```'
    );

    expect(parsed).toEqual({
      summary: 'Water cooler not cooling',
      building: 'Block B',
      floor: 'Floor 2',
      assetType: 'water_cooler',
      issueCategory: 'cooling',
      severity: 'high',
    });
  });

  it('rejects Gemini output with invalid enum values via zod', () => {
    expect(() =>
      parseAndValidateGeminiOutput(
        JSON.stringify({
          summary: 'Cooler fault',
          building: 'Block B',
          floor: 'Floor 2',
          assetType: 'water_cooler',
          issueCategory: 'unknown_category',
          severity: 'extreme',
        })
      )
    ).toThrow();
  });

  it('uses GEMINI_MODEL env var and returns analysed extraction on mocked Gemini 200 response', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      summary: 'Water cooler cooling failure in Block B Floor 2.',
                      building: 'Block B',
                      floor: 'Floor 2',
                      assetType: 'water_cooler',
                      issueCategory: 'cooling',
                      severity: 'high',
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const result = await extractIncidentWithGemini(
      'Water cooler in Block B Floor 2 stopped cooling.',
      {
        apiKey: 'test-key',
        model: 'gemini-2.5-pro-test',
        fetchFn: mockFetch as unknown as typeof fetch,
      }
    );

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch.mock.calls[0][0]).toContain('gemini-2.5-pro-test:generateContent');
    // The key must travel in a header, never in the URL.
    expect(mockFetch.mock.calls[0][0]).not.toContain('test-key');
    expect(mockFetch.mock.calls[0][1].headers['x-goog-api-key']).toBe('test-key');
    expect(mockFetch.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    expect(result.analysisStatus).toBe('analysed');
    expect(result.extraction?.issueCategory).toBe('cooling');
  });

  it('returns not_analysed when GEMINI_API_KEY is missing', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    const result = await extractIncidentWithGemini(
      'Water cooler in Block B Floor 2 stopped cooling.',
      { apiKey: '' }
    );

    expect(result.analysisStatus).toBe('not_analysed');
    expect(result.extraction).toBeNull();
  });

  it('returns not_analysed when mocked Gemini returns invalid schema or HTTP 500', async () => {
    const badSchemaFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '{"summary":"x","severity":"bad"}' }] } }],
        }),
        { status: 200 }
      )
    );

    const badRes = await extractIncidentWithGemini('Chiller unit fault in Block A Floor 3', {
      apiKey: 'test-key',
      model: 'gemini-2.5-flash',
      fetchFn: badSchemaFetch as unknown as typeof fetch,
    });
    expect(badRes.analysisStatus).toBe('not_analysed');

    const failFetch = vi.fn().mockResolvedValue(new Response('Server error', { status: 500 }));
    const errRes = await extractIncidentWithGemini('Chiller unit fault in Block A Floor 3', {
      apiKey: 'test-key',
      model: 'gemini-2.5-flash',
      fetchFn: failFetch as unknown as typeof fetch,
    });
    expect(errRes.analysisStatus).toBe('not_analysed');
  });

  it('still saves the incident report with not_analysed status when Gemini key is absent', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');

    const res = await handleSubmitIncident({
      rawDescription: 'Block B Floor 2 water cooler stopped cooling again.',
      reporterName: 'Vitest Runner',
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.incident.analysis_status).toBe('not_analysed');
      expect(res.incident.asset_id).toBe('11111111-1111-4111-8111-111111111101');
      expect(res.incident.match_status).toBe('matched');
      expect(res.incident.is_demo).toBe(false);
    }
  });

  it('normalises "second floor" for both Gemini extraction output and fallback parser to match DEMO-WC-B2', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');

    // 1. Fallback parser (no Gemini key)
    vi.stubEnv('GEMINI_API_KEY', '');
    const fallbackRes = await handleSubmitIncident({
      rawDescription: 'water cooler on Block B second floor dispensing warm water',
    });
    expect(fallbackRes.ok).toBe(true);
    if (fallbackRes.ok) {
      expect(fallbackRes.incident.extracted_floor).toBe('Floor 2');
      expect(fallbackRes.incident.asset_id).toBe('11111111-1111-4111-8111-111111111101');
      expect(fallbackRes.incident.match_status).toBe('matched');
      expect(fallbackRes.incident.is_demo).toBe(false);
    }

    // 2. Gemini output returning un-normalised "second floor"
    vi.stubEnv('GEMINI_API_KEY', 'mock-key');
    vi.stubEnv('GEMINI_MODEL', 'gemini-2.5-flash');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        summary: 'Water cooler warm water on second floor.',
                        building: 'Block B',
                        floor: 'second floor',
                        assetType: 'water_cooler',
                        issueCategory: 'cooling',
                        severity: 'medium',
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );

    const geminiRes = await handleSubmitIncident({
      rawDescription: 'water cooler on Block B second floor dispensing warm water',
    });
    expect(geminiRes.ok).toBe(true);
    if (geminiRes.ok) {
      expect(geminiRes.incident.analysis_status).toBe('analysed');
      expect(geminiRes.incident.extracted_floor).toBe('Floor 2');
      expect(geminiRes.incident.asset_id).toBe('11111111-1111-4111-8111-111111111101');
      expect(geminiRes.incident.match_status).toBe('matched');
      expect(geminiRes.incident.is_demo).toBe(false);
    }
  });
});

describe('DEMO seed dataset invariants', () => {
  it('contains 5 assets, 25 incidents over 90 days, and 4 recurring cooling failures on Block B Floor 2 water cooler', () => {
    const now = new Date('2026-12-09T12:00:00Z');
    const seed = createDemoSeed(now);

    expect(seed.assets).toHaveLength(5);
    expect(seed.incidents).toHaveLength(25);
    expect(seed.assets.every((a) => a.is_demo && a.name.includes('[DEMO]'))).toBe(true);
    expect(seed.incidents.every((i) => i.is_demo)).toBe(true);
    expect(seed.incidents.every((i) => !(i.match_reason ?? '').includes('\u2014'))).toBe(true);

    const wc = seed.assets.find(
      (a) =>
        a.asset_type === 'water_cooler' &&
        a.building === 'Block B' &&
        a.floor === 'Floor 2'
    );
    expect(wc).toBeDefined();

    const wcCoolingFailures = seed.incidents.filter(
      (i) => i.asset_id === wc!.id && i.issue_category === 'cooling'
    );
    expect(wcCoolingFailures).toHaveLength(4);
  });

  it('falls back to not_analysed when Gemini is slower than the timeout', async () => {
    const slowFetch = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new DOMException('The operation was aborted due to timeout', 'TimeoutError')));
        })
    );
    const result = await extractIncidentWithGemini('Lift stuck in Block A.', {
      apiKey: 'test-key',
      model: 'm',
      fetchFn: slowFetch as unknown as typeof fetch,
      timeoutMs: 20,
    });
    expect(result.analysisStatus).toBe('not_analysed');
    expect(result.extraction).toBeNull();
    expect(result.errorReason).toMatch(/timeout|aborted/i);
  });
});
