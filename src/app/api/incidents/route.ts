import { NextResponse } from 'next/server';
import { handleSubmitIncident } from '@/lib/incidents/submitIncident';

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

    const result = await handleSubmitIncident(body);
    if (!result.ok) {
      return NextResponse.json(result, { status: result.status });
    }

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Internal server error.',
      },
      { status: 500 }
    );
  }
}
