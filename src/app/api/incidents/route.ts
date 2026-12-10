import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { handleSubmitIncident } from '@/lib/incidents/submitIncident';
import { clientKey, createRateLimiter } from '@/lib/security/rateLimit';

const MAX_DESCRIPTION_LENGTH = 5000;
/** Hard cap on the raw request body, checked before parsing JSON. */
export const MAX_BODY_BYTES = 16 * 1024;
/** Each client may submit 10 reports per minute. */
export const reportRateLimiter = createRateLimiter({ limit: 10, windowMs: 60_000 });

export async function POST(request: Request) {
  const limit = reportRateLimiter.check(clientKey(request.headers));
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Too many reports from this device. Please wait a minute and try again.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  const declaredLength = Number(request.headers.get('content-length') ?? 0);
  if (declaredLength > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false, error: 'Request body is too large.' }, { status: 413 });
  }

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        {
          ok: false,
          error: 'Request body must be valid JSON.',
          fieldErrors: {},
        },
        { status: 400 }
      );
    }

    const candidate = body as Record<string, unknown>;
    if (typeof candidate.rawDescription === 'string' && candidate.rawDescription.length > MAX_DESCRIPTION_LENGTH) {
      return NextResponse.json(
        {
          ok: false,
          error: `Incident description exceeds the ${MAX_DESCRIPTION_LENGTH}-character limit.`,
          fieldErrors: {
            rawDescription: [`Description cannot exceed ${MAX_DESCRIPTION_LENGTH} characters.`],
          },
        },
        { status: 400 }
      );
    }

    const result = await handleSubmitIncident(body);
    if (!result.ok) {
      return NextResponse.json(result, { status: result.status });
    }

    refreshCachedPages();
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error('[POST /api/incidents] Unexpected internal error:', err);
    return NextResponse.json(
      {
        ok: false,
        error: 'Unable to save incident report right now. Please try again later.',
      },
      { status: 500 }
    );
  }
}

/**
 * Pages are cached (ISR). After a new report is saved, mark them stale so the
 * dashboard, asset and incident pages show it on the next visit.
 */
function refreshCachedPages(): void {
  try {
    revalidatePath('/', 'layout');
  } catch (err) {
    // Never fail a saved report because cache refresh is unavailable (e.g. in unit tests).
    console.warn('[POST /api/incidents] Page revalidation skipped:', err instanceof Error ? err.message : err);
  }
}
