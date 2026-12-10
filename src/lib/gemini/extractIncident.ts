import { z } from 'zod';
import type { AnalysisStatus, IssueCategory, Severity } from '@/lib/types';

export const incidentReportInputSchema = z.object({
  rawDescription: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters.')
    .max(2000, 'Description cannot exceed 2000 characters.'),
  reporterName: z
    .string()
    .trim()
    .max(100, 'Reporter name cannot exceed 100 characters.')
    .optional()
    .or(z.literal('')),
  buildingHint: z.string().trim().max(80).optional().or(z.literal('')),
  floorHint: z.string().trim().max(80).optional().or(z.literal('')),
  assetTypeHint: z.string().trim().max(80).optional().or(z.literal('')),
  reportedAt: z
    .string()
    .datetime({ offset: true })
    .optional()
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
    .optional(),
});

export type IncidentReportInput = z.infer<typeof incidentReportInputSchema>;

export const geminiExtractionSchema = z.object({
  summary: z.string().trim().min(3).max(300),
  building: z.string().trim().min(1).nullable(),
  floor: z.string().trim().min(1).nullable(),
  assetType: z.string().trim().min(1).nullable(),
  issueCategory: z.enum([
    'cooling',
    'electrical',
    'mechanical',
    'plumbing',
    'safety',
    'other',
  ]),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
});

export type GeminiExtraction = z.infer<typeof geminiExtractionSchema>;

export interface ExtractionResult {
  analysisStatus: AnalysisStatus;
  extraction: GeminiExtraction | null;
  modelUsed: string | null;
  errorReason: string | null;
}

type FetchLike = typeof fetch;

/** Upper bound for one Gemini call before falling back to deterministic parsing. */
export const GEMINI_TIMEOUT_MS = 8000;

/**
 * Validates raw JSON text returned by Gemini against `geminiExtractionSchema`.
 * Handles optional markdown code fences cleanly.
 */
export function parseAndValidateGeminiOutput(rawText: string): GeminiExtraction {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const parsedJson = JSON.parse(cleaned);
  return geminiExtractionSchema.parse(parsedJson);
}

/**
 * Calls Google Gemini REST API on the server using `GEMINI_MODEL` and `GEMINI_API_KEY`.
 * Never throws on API failure, missing key, or invalid output; returns
 * `analysisStatus: 'not_analysed'` so the incident report is still saved.
 */
export async function extractIncidentWithGemini(
  rawDescription: string,
  options?: {
    apiKey?: string;
    model?: string;
    fetchFn?: FetchLike;
    timeoutMs?: number;
  }
): Promise<ExtractionResult> {
  const apiKey = options?.apiKey ?? process.env.GEMINI_API_KEY;
  const model = (options?.model ?? process.env.GEMINI_MODEL)?.trim() || 'gemini-3.5-flash';
  const fetchFn = options?.fetchFn ?? fetch;
  const timeoutMs = options?.timeoutMs ?? GEMINI_TIMEOUT_MS;

  if (!apiKey || !apiKey.trim()) {
    return {
      analysisStatus: 'not_analysed',
      extraction: null,
      modelUsed: null,
      errorReason: 'GEMINI_API_KEY is not configured.',
    };
  }

  const prompt = [
    'Extract structured facility incident fields from the following report.',
    'Return ONLY valid JSON matching this schema:',
    '{',
    '  "summary": string (concise 1-sentence summary),',
    '  "building": string | null (e.g. "Block B"),',
    '  "floor": string | null (e.g. "Floor 2", "Basement"),',
    '  "assetType": string | null (e.g. "water cooler", "hvac", "elevator", "generator", "ups"),',
    '  "issueCategory": "cooling" | "electrical" | "mechanical" | "plumbing" | "safety" | "other",',
    '  "severity": "low" | "medium" | "high" | "critical"',
    '}',
    '',
    `Incident report: """${rawDescription}"""`,
  ].join('\n');

  try {
    // The API key travels in a header, never in the URL, so it cannot leak into request logs.
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    const response = await fetchFn(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      // Fail fast: a slow model must not hold the request open. The deterministic fallback takes over.
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      return {
        analysisStatus: 'not_analysed',
        extraction: null,
        modelUsed: model,
        errorReason: `Gemini API returned HTTP ${response.status}`,
      };
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return {
        analysisStatus: 'not_analysed',
        extraction: null,
        modelUsed: model,
        errorReason: 'Gemini returned empty candidate text.',
      };
    }

    const extraction = parseAndValidateGeminiOutput(rawText);
    return {
      analysisStatus: 'analysed',
      extraction,
      modelUsed: model,
      errorReason: null,
    };
  } catch (err) {
    return {
      analysisStatus: 'not_analysed',
      extraction: null,
      modelUsed: model,
      errorReason: err instanceof Error ? err.message : 'Unknown Gemini extraction error',
    };
  }
}

/**
 * Deterministic fallback category/severity guess when Gemini is unavailable
 * so saved `not_analysed` reports still carry valid enum values.
 */
export function inferFallbackCategoryAndSeverity(rawDescription: string): {
  issueCategory: IssueCategory;
  severity: Severity;
} {
  const text = rawDescription.toLowerCase();

  let issueCategory: IssueCategory = 'other';
  if (/(cool|warm water|chill|refrigerant|compressor|thermostat|overheat)/.test(text)) {
    issueCategory = 'cooling';
  } else if (/(power|voltage|breaker|spark|electric|outage|battery|tripped)/.test(text)) {
    issueCategory = 'electrical';
  } else if (/(leak|pipe|drain|water on floor|valve|flood)/.test(text)) {
    issueCategory = 'plumbing';
  } else if (/(stuck|door|vibration|noise|motor|belt|bearing|jam)/.test(text)) {
    issueCategory = 'mechanical';
  } else if (/(smoke|fire|alarm|hazard|shock|injury|safety)/.test(text)) {
    issueCategory = 'safety';
  }

  let severity: Severity = 'medium';
  if (/(smoke|fire|spark|trapped|shutdown|critical|emergency|flood)/.test(text)) {
    severity = 'critical';
  } else if (/(failed|stopped|not cooling|outage|broken|major)/.test(text)) {
    severity = 'high';
  } else if (/(minor|slight|cosmetic|noise|slow)/.test(text)) {
    severity = 'low';
  }

  return { issueCategory, severity };
}
