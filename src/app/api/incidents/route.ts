import { NextResponse } from 'next/server';
import { handleSubmitIncident } from '@/lib/incidents/submitIncident';

const MAX_DESCRIPTION_LENGTH = 5000;

export async function POST(request: Request) {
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
    if (
      typeof candidate.rawDescription === 'string' &&
      candidate.rawDescription.length > MAX_DESCRIPTION_LENGTH
    ) {
      return NextResponse.json(
        {
          ok: false,
          error: `Incident description exceeds the ${MAX_DESCRIPTION_LENGTH}-character limit.`,
          fieldErrors: {
            rawDescription: [
              `Description cannot exceed ${MAX_DESCRIPTION_LENGTH} characters.`,
            ],
          },
        },
        { status: 400 }
      );
    }

    const result = await handleSubmitIncident(body);
    if (!result.ok) {
      return NextResponse.json(result, { status: result.status });
    }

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
