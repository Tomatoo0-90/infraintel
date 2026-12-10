'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, Send, Sparkles } from 'lucide-react';
import { Card, RiskBadge, Tag, buttonPrimary, buttonSecondary, cx, inputBase } from '@/components/ui';
import { stripDemoPrefix } from '@/lib/format';
import type { AssetMatchResult, Incident } from '@/lib/types';

interface ApiSuccess {
  ok: true;
  incident: Incident;
  match: AssetMatchResult;
  extractionError: string | null;
}

interface ApiError {
  ok: false;
  error: string;
  fieldErrors?: Record<string, string[] | undefined>;
}

const MAX = 5000;
const MIN = 10;

const EXAMPLES = [
  {
    label: 'Water cooler',
    text: 'The water cooler on Block B second floor has stopped cooling again, only warm water is coming out.',
  },
  {
    label: 'Lift',
    text: 'Lift in Block A ground floor stopped between floors for a minute and the doors would not open.',
  },
  {
    label: 'Unclear location',
    text: 'Strange metallic rattle near the Block A stairwell, not sure which machine it is.',
  },
];

function signal(result: ApiSuccess, key: string): string | null {
  const top = result.match.candidates[0];
  const hit = top?.matchedSignals.find((sig) => sig.startsWith(`${key}:`));
  return hit ? hit.slice(key.length + 1) : null;
}

function prettify(value: string | null): string {
  if (!value) return 'Not mentioned';
  return value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function ReportIncidentPage() {
  const [rawDescription, setRawDescription] = useState('');
  const [reporterName, setReporterName] = useState('');
  const [buildingHint, setBuildingHint] = useState('');
  const [floorHint, setFloorHint] = useState('');
  const [assetTypeHint, setAssetTypeHint] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ApiSuccess | null>(null);

  const tooShort = rawDescription.trim().length > 0 && rawDescription.trim().length < MIN;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (rawDescription.trim().length < MIN) {
      setErrorMsg(`Please describe the problem in at least ${MIN} characters.`);
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    setResult(null);
    try {
      const response = await fetch('/api/incidents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawDescription, reporterName, buildingHint, floorHint, assetTypeHint }),
      });
      const data = (await response.json()) as ApiSuccess | ApiError;
      if (!response.ok || !data.ok) {
        const apiErr = data as ApiError;
        const firstFieldErr = apiErr.fieldErrors ? Object.values(apiErr.fieldErrors).flat().find(Boolean) : null;
        setErrorMsg(firstFieldErr || apiErr.error || 'Could not save the report. Please try again.');
        return;
      }
      setResult(data);
      setRawDescription('');
    } catch {
      setErrorMsg('Network problem - the report was not sent. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const describedBy = ['desc-help', errorMsg ? 'form-error' : null].filter(Boolean).join(' ');

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-accent">Report an issue</p>
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">What is broken?</h1>
        <p className="mt-2 text-[15px] text-muted">
          Write it the way you would tell a friend. No asset codes or technical words needed - INFRAINTEL works out
          which machine you mean.
        </p>
      </div>

      <Card as="div" className="p-5 sm:p-6">
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="rawDescription" className="text-sm font-medium text-ink">
                Describe the problem{' '}
                <span className="text-risk-critical" aria-hidden="true">
                  *
                </span>
                <span className="sr-only">(required)</span>
              </label>
              <span
                className={cx('text-xs tabular', rawDescription.length > MAX ? 'text-risk-critical' : 'text-faint')}
                aria-hidden="true"
              >
                {rawDescription.length}/{MAX}
              </span>
            </div>
            <textarea
              id="rawDescription"
              name="rawDescription"
              required
              rows={5}
              maxLength={MAX}
              value={rawDescription}
              onChange={(e) => {
                setRawDescription(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              aria-required="true"
              aria-invalid={Boolean(errorMsg) || tooShort}
              aria-describedby={describedBy}
              placeholder="e.g. The water cooler near room 204 on Block B second floor stopped cooling again."
              className={cx(inputBase, 'mt-2 resize-y leading-relaxed')}
            />
            <p id="desc-help" className="mt-1.5 text-xs text-muted">
              Mention what it is, where it is, and what is wrong.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-faint">Try an example:</span>
              {EXAMPLES.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  onClick={() => {
                    setRawDescription(ex.text);
                    setErrorMsg(null);
                  }}
                  className="rounded-full border border-line-strong px-3 py-1 text-xs text-muted transition-colors hover:border-accent/60 hover:text-ink"
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </div>

          <details className="group rounded-xl border border-line bg-surface-2 p-4">
            <summary className="cursor-pointer text-sm font-medium text-ink">
              Add optional details <span className="font-normal text-muted">(helps when the location is unclear)</span>
            </summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reporterName" className="mb-1.5 block text-xs font-medium text-muted">
                  Your name
                </label>
                <input
                  id="reporterName"
                  type="text"
                  autoComplete="name"
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  className={inputBase}
                />
              </div>
              <div>
                <label htmlFor="buildingHint" className="mb-1.5 block text-xs font-medium text-muted">
                  Building
                </label>
                <input
                  id="buildingHint"
                  type="text"
                  value={buildingHint}
                  onChange={(e) => setBuildingHint(e.target.value)}
                  placeholder="e.g. Block B"
                  className={inputBase}
                />
              </div>
              <div>
                <label htmlFor="floorHint" className="mb-1.5 block text-xs font-medium text-muted">
                  Floor
                </label>
                <input
                  id="floorHint"
                  type="text"
                  value={floorHint}
                  onChange={(e) => setFloorHint(e.target.value)}
                  placeholder="e.g. 2nd floor"
                  className={inputBase}
                />
              </div>
              <div>
                <label htmlFor="assetTypeHint" className="mb-1.5 block text-xs font-medium text-muted">
                  Type of equipment
                </label>
                <input
                  id="assetTypeHint"
                  type="text"
                  value={assetTypeHint}
                  onChange={(e) => setAssetTypeHint(e.target.value)}
                  placeholder="e.g. water cooler, lift, AC"
                  className={inputBase}
                />
              </div>
            </div>
          </details>

          <div aria-live="assertive">
            {errorMsg && (
              <p
                id="form-error"
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-risk-critical/40 bg-risk-critical/10 p-3 text-sm text-ink"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-risk-critical" aria-hidden="true" />
                {errorMsg}
              </p>
            )}
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-faint">
              Your report is read by Gemini on the server. Nothing is shared with third parties.
            </p>
            <button type="submit" disabled={submitting} className={buttonPrimary}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Analysing report...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  Submit report
                </>
              )}
            </button>
          </div>
        </form>
      </Card>

      <div aria-live="polite">
        {result && (
          <Card className="p-5 sm:p-6" aria-labelledby="saved-heading">
            <h2 id="saved-heading" className="flex items-center gap-2 text-lg font-semibold text-ink">
              <CheckCircle2 className="h-5 w-5 text-risk-low" aria-hidden="true" />
              Report saved
            </h2>
            <p className="mt-1 text-sm text-muted">Here is what INFRAINTEL did with it.</p>

            <ol className="mt-5 space-y-4">
              <li className="rounded-xl bg-surface-2 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent/15 text-xs font-bold text-accent">
                    1
                  </span>
                  <span className="font-medium text-ink">Understood the report</span>
                  {result.incident.analysis_status === 'analysed' ? (
                    <Tag tone="accent">
                      <Sparkles className="mr-1 h-3 w-3" aria-hidden="true" /> Read by Gemini
                    </Tag>
                  ) : (
                    <Tag>Rule-based fallback</Tag>
                  )}
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-xs text-muted">Building</dt>
                    <dd className="text-ink">
                      {prettify(result.incident.extracted_building ?? signal(result, 'building'))}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Floor</dt>
                    <dd className="text-ink">{prettify(result.incident.extracted_floor ?? signal(result, 'floor'))}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Equipment</dt>
                    <dd className="text-ink">
                      {prettify(result.incident.extracted_asset_type ?? signal(result, 'type'))}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Severity</dt>
                    <dd>
                      <RiskBadge level={result.incident.severity} size="xs" />
                    </dd>
                  </div>
                </dl>
                {result.extractionError && (
                  <p className="mt-3 text-xs text-muted">
                    Gemini was not available, so simple keyword rules were used instead. The report is still saved.
                  </p>
                )}
              </li>

              <li className="rounded-xl bg-surface-2 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent/15 text-xs font-bold text-accent">
                    2
                  </span>
                  <span className="font-medium text-ink">Linked to an asset</span>
                  {result.incident.match_status === 'matched' ? (
                    <Tag tone="live">Confident match</Tag>
                  ) : (
                    <Tag tone="warn">Needs a person to confirm</Tag>
                  )}
                </div>
                <p className="mt-2 text-sm text-muted">{stripDemoPrefix(result.match.reason)}</p>
                {result.match.candidates.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {result.match.candidates.slice(0, 3).map((c) => (
                      <li key={c.assetId} className="flex items-center gap-3 text-sm">
                        <span className="w-40 truncate text-ink">{stripDemoPrefix(c.assetName)}</span>
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
                          <span
                            className="block h-full rounded-full bg-accent"
                            style={{ width: `${Math.min(100, (c.score / 150) * 100)}%` }}
                          />
                        </span>
                        <span className="w-14 text-right text-xs text-muted tabular">{c.score} pts</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>

              <li className="rounded-xl bg-surface-2 p-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent/15 text-xs font-bold text-accent">
                    3
                  </span>
                  <span className="font-medium text-ink">Updated risk and prediction</span>
                </div>
                <p className="mt-2 text-sm text-muted">
                  The asset&rsquo;s risk score, repeated-failure check and next-failure prediction now include this
                  report.
                </p>
              </li>
            </ol>

            <div className="mt-5 flex flex-wrap gap-2">
              {result.incident.asset_id && (
                <Link href={`/assets/${result.incident.asset_id}`} className={buttonPrimary}>
                  See the asset <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
              <button type="button" onClick={() => setResult(null)} className={buttonSecondary}>
                Report another issue
              </button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
