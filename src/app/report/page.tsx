'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Send,
  Sparkles,
} from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { RiskBadge } from '@/components/RiskBadge';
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

export default function ReportIncidentPage() {
  const [rawDescription, setRawDescription] = useState('');
  const [reporterName, setReporterName] = useState('Demo Ops');
  const [buildingHint, setBuildingHint] = useState('');
  const [floorHint, setFloorHint] = useState('');
  const [assetTypeHint, setAssetTypeHint] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ApiSuccess | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setResult(null);

    try {
      const response = await fetch('/api/incidents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawDescription,
          reporterName,
          buildingHint,
          floorHint,
          assetTypeHint,
        }),
      });

      const data = (await response.json()) as ApiSuccess | ApiError;
      if (!response.ok || !data.ok) {
        const apiErr = data as ApiError;
        const firstFieldErr = apiErr.fieldErrors
          ? Object.values(apiErr.fieldErrors).flat().find(Boolean)
          : null;
        setErrorMsg(firstFieldErr || apiErr.error || 'Failed to submit incident.');
        return;
      }

      setResult(data);
      setRawDescription('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error submitting report.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar activePath="/report" />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 mb-3"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Command Center
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Report Incident
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Server-side Gemini extraction + deterministic asset matching. If Gemini is unavailable, the report still saves with <code className="font-mono text-slate-300">not_analysed</code> status.
          </p>
        </div>

        {/* Quick DEMO fill presets */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400 font-mono">DEMO Presets:</span>
          <button
            type="button"
            onClick={() => {
              setRawDescription(
                'Water cooler on Block B Floor 2 is dispensing warm water and humming loudly.'
              );
              setBuildingHint('');
              setFloorHint('');
              setAssetTypeHint('');
            }}
            className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:border-amber-500/50 text-slate-200 transition-colors"
          >
            Block B Floor 2 Water Cooler
          </button>
          <button
            type="button"
            onClick={() => {
              setRawDescription(
                'Strange metallic rattle heard near Block A stairwell, unclear which machine.'
              );
              setBuildingHint('');
              setFloorHint('');
              setAssetTypeHint('');
            }}
            className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:border-amber-500/50 text-slate-200 transition-colors"
          >
            Uncertain Match (Needs Review)
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 space-y-5"
        >
          <div>
            <label
              htmlFor="rawDescription"
              className="block text-sm font-medium text-slate-200 mb-1.5"
            >
              Incident Description <span className="text-rose-400">*</span>
            </label>
            <textarea
              id="rawDescription"
              required
              minLength={10}
              rows={4}
              value={rawDescription}
              onChange={(e) => setRawDescription(e.target.value)}
              placeholder="Describe what failed, where it is located (e.g., Block B, Floor 2), and asset type (e.g., water cooler, HVAC, elevator)..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="reporterName"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Reporter Name (DEMO)
              </label>
              <input
                id="reporterName"
                type="text"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="buildingHint"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Building Hint (optional)
              </label>
              <input
                id="buildingHint"
                type="text"
                value={buildingHint}
                onChange={(e) => setBuildingHint(e.target.value)}
                placeholder="e.g. Block B"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="floorHint"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Floor Hint (optional)
              </label>
              <input
                id="floorHint"
                type="text"
                value={floorHint}
                onChange={(e) => setFloorHint(e.target.value)}
                placeholder="e.g. Floor 2"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="assetTypeHint"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Asset Type Hint (optional)
              </label>
              <input
                id="assetTypeHint"
                type="text"
                value={assetTypeHint}
                onChange={(e) => setAssetTypeHint(e.target.value)}
                placeholder="e.g. water cooler, hvac, elevator"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-sm text-rose-200 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-semibold text-sm transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analysing & Saving...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Submit Incident Report
                </>
              )}
            </button>
          </div>
        </form>

        {result && (
          <section className="rounded-xl border border-emerald-500/40 bg-slate-900/80 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-300 font-semibold">
                <CheckCircle2 className="h-5 w-5" />
                <span>Incident Saved</span>
              </div>
              <div className="flex items-center gap-2">
                {!result.incident.is_demo && (
                  <span className="px-2.5 py-0.5 rounded text-xs font-mono border bg-emerald-500/15 text-emerald-300 border-emerald-500/30">
                    Live report
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-mono border ${
                    result.incident.analysis_status === 'analysed'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  {result.incident.analysis_status === 'analysed'
                    ? 'analysed'
                    : 'not analysed'}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded text-xs font-mono border ${
                    result.incident.match_status === 'matched'
                      ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                      : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                  }`}
                >
                  {result.incident.match_status === 'matched'
                    ? 'matched'
                    : 'needs review'}
                </span>
              </div>
            </div>

            {result.extractionError && (
              <p className="text-xs text-slate-400">
                Gemini fallback active ({result.extractionError}). Report saved with{' '}
                <code className="font-mono text-slate-200">not_analysed</code> status and deterministic matching.
              </p>
            )}

            <div className="grid sm:grid-cols-2 gap-3 text-sm rounded-lg border border-slate-800 bg-slate-950/70 p-4">
              <div>
                <span className="text-xs text-slate-400 block">Category & Severity</span>
                <div className="mt-1 flex items-center gap-2">
                  <span className="font-mono text-slate-200">
                    {result.incident.issue_category}
                  </span>
                  <RiskBadge level={result.incident.severity} />
                </div>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Extracted Location / Type</span>
                <div className="mt-1 font-mono text-xs text-slate-200">
                  {result.incident.extracted_building ?? '—'} ·{' '}
                  {result.incident.extracted_floor ?? '—'} ·{' '}
                  {result.incident.extracted_asset_type ?? '—'}
                </div>
              </div>
              <div className="sm:col-span-2">
                <span className="text-xs text-slate-400 block">Asset Match</span>
                <div className="mt-1 text-slate-200">{result.match.reason}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {result.incident.asset_id && (
                <Link
                  href={`/assets/${result.incident.asset_id}`}
                  className="px-4 py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-200 text-xs font-semibold transition-colors"
                >
                  Open Matched Asset Detail →
                </Link>
              )}
              <Link
                href="/"
                className="px-4 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-slate-200 text-xs font-medium transition-colors"
              >
                Return to Command Center
              </Link>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
