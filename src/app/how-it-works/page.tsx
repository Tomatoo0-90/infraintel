import type { Metadata } from 'next';
import Link from 'next/link';
import { Brain, CalendarClock, FileText, GitMerge, Gauge, ShieldCheck, Target } from 'lucide-react';
import { Card, PageHeader, buttonPrimary } from '@/components/ui';
import { getAllData } from '@/lib/db/repository';
import { buildAssetInsights } from '@/lib/insights/insights';
import { summarizeBacktests } from '@/lib/insights/reliability';

export const metadata: Metadata = { title: 'How it works' };

/** Accuracy figures are recomputed at most every 30 s. */
export const revalidate = 30;

const STEPS = [
  {
    icon: Brain,
    title: '1. Understand the report',
    who: 'Gemini (AI)',
    body: 'Gemini reads the plain-language complaint and returns structured JSON: building, floor, equipment type, problem category and severity. The output is validated with a strict schema and treated as untrusted. If Gemini is unavailable, keyword rules take over so no report is lost.',
  },
  {
    icon: GitMerge,
    title: '2. Link it to an asset',
    who: 'Deterministic code',
    body: 'Each asset gets match points for building (40), floor (30), equipment type (30) and asset code (50). A confident match needs strong evidence with no close tie; anything weaker is saved as "needs review" so a person confirms it instead of the system guessing.',
  },
  {
    icon: Gauge,
    title: '3. Score the risk (0-100)',
    who: 'Deterministic code',
    body: 'Four factors are added up: how often it fails (up to 30), how severe the failures are (up to 25), whether the same failure keeps repeating (up to 25), and overdue maintenance plus importance (up to 20). 0-24 is low, 25-49 medium, 50-74 high, 75-100 critical.',
  },
  {
    icon: CalendarClock,
    title: '4. Predict the next failure',
    who: 'Statistics',
    body: 'From the dates of past failures INFRAINTEL measures the gaps between them. The next failure is expected at last failure + mean gap, with a window of ± one standard deviation. With fewer than 3 failures it says "not enough history" rather than guessing.',
  },
  {
    icon: Target,
    title: '5. Check the prediction against reality',
    who: 'Statistics',
    body: "A prediction is only useful if it works. INFRAINTEL re-runs the model on each asset's past using only the failures before each one (no peeking at the future) and measures how many days it was off. It also checks whether each repair held or the asset failed again within 30 days.",
  },
  {
    icon: FileText,
    title: '6. Recommend and draft a work order',
    who: 'Deterministic code',
    body: 'Priority (P1 urgent to P4 routine), the responsible team and a due date come from the score, the repeat pattern and the prediction window. A work order can be drafted with all the evidence attached - but it always waits for a manager to approve it.',
  },
];

export default async function HowItWorksPage() {
  const { assets, incidents, maintenanceRecords } = await getAllData();
  const insights = buildAssetInsights(assets, incidents, maintenanceRecords);
  const accuracy = summarizeBacktests(insights.map((i) => i.backtest));
  const failedRepairs = insights.flatMap((i) => i.repairs).filter((r) => r.outcome === 'failed_again').length;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Method"
        title="How INFRAINTEL turns complaints into intelligence"
        description="AI is used where it is genuinely good - understanding messy human language. Every number you see is calculated by transparent code that is covered by automated tests."
      />

      <Card className="p-5 sm:p-6" aria-labelledby="accuracy-heading">
        <h2 id="accuracy-heading" className="font-semibold text-ink">
          Measured on the current data
        </h2>
        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-surface-2 p-4">
            <dt className="text-xs text-muted">Past failures re-predicted</dt>
            <dd className="mt-1 text-2xl font-semibold text-ink tabular">{accuracy.checks.length}</dd>
          </div>
          <div className="rounded-xl bg-surface-2 p-4">
            <dt className="text-xs text-muted">Average forecast error</dt>
            <dd className="mt-1 text-2xl font-semibold text-ink tabular">
              {accuracy.meanAbsErrorDays === null ? 'n/a' : `${accuracy.meanAbsErrorDays} days`}
            </dd>
          </div>
          <div className="rounded-xl bg-surface-2 p-4">
            <dt className="text-xs text-muted">Repairs that did not hold</dt>
            <dd className="mt-1 text-2xl font-semibold text-ink tabular">{failedRepairs}</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-muted">
          Computed live from the records in the system. With the demo data these figures describe synthetic examples,
          not a real campus.
        </p>
      </Card>

      <ol className="grid gap-4 md:grid-cols-2">
        {STEPS.map(({ icon: Icon, title, who, body }) => (
          <li key={title}>
            <Card as="article" className="h-full p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent"
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-semibold text-ink">{title}</h2>
                  <p className="text-xs text-muted">{who}</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-muted">{body}</p>
            </Card>
          </li>
        ))}
        <li>
          <Card as="article" className="h-full p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-risk-low/10 text-risk-low"
              >
                <ShieldCheck className="h-5 w-5" />
              </span>
              <h2 className="font-semibold text-ink">Honest by design</h2>
            </div>
            <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-muted">
              <li>API keys stay on the server; the public database key can only read.</li>
              <li>Sample records are labelled &ldquo;Demo data&rdquo;; new reports are &ldquo;Live report&rdquo;.</li>
              <li>The risk weights are a transparent heuristic, not yet validated on real campus data.</li>
              <li>The system drafts work orders; people approve them.</li>
            </ul>
          </Card>
        </li>
      </ol>

      <Card className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold text-ink">Try it yourself</h2>
          <p className="text-sm text-muted">
            Report a broken water cooler and watch it link to the asset and update its risk.
          </p>
        </div>
        <Link href="/report" className={buttonPrimary}>
          Report an issue
        </Link>
      </Card>
    </div>
  );
}
