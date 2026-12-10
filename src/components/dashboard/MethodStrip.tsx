import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Card } from '@/components/ui';

const STEPS = [
  { n: '1', t: 'Understand', d: 'Gemini extracts asset, place, type and severity' },
  { n: '2', t: 'Match', d: 'Rules link the report to one asset or flag it' },
  { n: '3', t: 'Score', d: 'Explainable 0-100 risk from 4 factors' },
  { n: '4', t: 'Predict', d: 'Next failure from time between failures' },
];

/** Compact explanation of the pipeline, linking to the full method page. */
export function MethodStrip() {
  return (
    <Card className="p-5 sm:p-6" aria-labelledby="how-heading">
      <div className="grid gap-6 md:grid-cols-[1fr_2fr] md:items-center">
        <div>
          <h2 id="how-heading" className="text-[15px] font-semibold text-ink">
            How a complaint becomes intelligence
          </h2>
          <p className="mt-1 text-sm text-muted">
            Gemini reads the report. Everything after that is transparent, tested code.
          </p>
          <Link
            href="/how-it-works"
            className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
          >
            See the full method <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {STEPS.map((s) => (
            <li key={s.n} className="rounded-xl bg-surface-2 p-3">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent/15 text-xs font-bold text-accent">
                {s.n}
              </span>
              <p className="mt-2 text-sm font-medium text-ink">{s.t}</p>
              <p className="mt-0.5 text-xs text-muted">{s.d}</p>
            </li>
          ))}
        </ol>
      </div>
    </Card>
  );
}
