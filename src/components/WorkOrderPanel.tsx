'use client';

import { useState } from 'react';
import { Check, ClipboardCopy, FileText, Printer } from 'lucide-react';
import type { WorkOrderDraft } from '@/lib/insights/insights';
import { PriorityBadge, buttonPrimary, buttonSecondary } from '@/components/ui';

function toPlainText(wo: WorkOrderDraft): string {
  return [
    `WORK ORDER DRAFT ${wo.id} (pending approval)`,
    `Title: ${wo.title}`,
    `Asset: ${wo.assetName} (${wo.assetCode})`,
    `Location: ${wo.location}`,
    `Priority: ${wo.priority}   Team: ${wo.department}`,
    `Complete by: ${new Date(wo.dueBy).toDateString()}`,
    '',
    'Scope:',
    ...wo.scope.map((s) => `- ${s}`),
    '',
    'Evidence:',
    ...wo.evidence.map((e) => `- ${e}`),
  ].join('\n');
}

export function WorkOrderPanel({ draft }: { draft: WorkOrderDraft }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(toPlainText(draft));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={buttonPrimary}
        aria-expanded={false}
        aria-controls="work-order-draft"
      >
        <FileText className="h-4 w-4" aria-hidden="true" />
        Draft work order
      </button>
    );
  }

  return (
    <div id="work-order-draft" className="rounded-2xl border border-accent/40 bg-canvas p-5" aria-live="polite">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-accent">
            Work order draft · needs approval
          </p>
          <h3 className="mt-1 text-base font-semibold text-ink">{draft.title}</h3>
          <p className="mt-0.5 font-mono text-xs text-muted">{draft.id}</p>
        </div>
        <PriorityBadge priority={draft.priority} />
      </div>

      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs text-muted">Location</dt>
          <dd className="text-ink">{draft.location}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Assigned team</dt>
          <dd className="text-ink">{draft.department}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Complete by</dt>
          <dd className="text-ink">
            {new Date(draft.dueBy).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
          </dd>
        </div>
      </dl>

      <h4 className="mt-5 text-sm font-medium text-ink">Scope of work</h4>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
        {draft.scope.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>

      <h4 className="mt-4 text-sm font-medium text-ink">Evidence</h4>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
        {draft.evidence.map((e) => (
          <li key={e}>{e}</li>
        ))}
      </ul>

      <p className="mt-4 rounded-lg bg-surface-2 p-3 text-xs text-muted">
        INFRAINTEL only drafts work orders. A facilities manager must review and approve it before anyone is assigned.
      </p>

      <div className="no-print mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={copy} className={buttonSecondary}>
          {copied ? (
            <Check className="h-4 w-4 text-risk-low" aria-hidden="true" />
          ) : (
            <ClipboardCopy className="h-4 w-4" aria-hidden="true" />
          )}
          {copied ? 'Copied' : 'Copy as text'}
        </button>
        <button type="button" onClick={() => window.print()} className={buttonSecondary}>
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print
        </button>
        <button type="button" onClick={() => setOpen(false)} className="px-3 text-sm text-muted hover:text-ink">
          Close
        </button>
      </div>
      <span className="sr-only" role="status">
        {copied ? 'Work order copied to clipboard' : ''}
      </span>
    </div>
  );
}
