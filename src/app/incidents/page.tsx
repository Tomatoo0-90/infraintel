import type { Metadata } from 'next';
import Link from 'next/link';
import { IncidentsExplorer, type IncidentRow } from '@/components/IncidentsExplorer';
import { PageHeader, buttonPrimary } from '@/components/ui';
import { getAllData } from '@/lib/db/repository';
import { displayName, formatDate, stripDemoPrefix } from '@/lib/format';
import type { IssueCategory } from '@/lib/types';

/** Re-rendered at most every 30 s; new reports trigger an immediate refresh. */
export const revalidate = 30;
export const metadata: Metadata = { title: 'Incidents' };

export default async function IncidentsPage() {
  const { assets, incidents } = await getAllData();
  const names = new Map(assets.map((a) => [a.id, displayName(a.name)]));

  const rows: IncidentRow[] = incidents.map((inc) => ({
    id: inc.id,
    date: formatDate(inc.reported_at),
    description: stripDemoPrefix(inc.summary || inc.raw_description),
    assetId: inc.asset_id,
    assetName: inc.asset_id ? (names.get(inc.asset_id) ?? 'Unknown asset') : null,
    category: inc.issue_category,
    severity: inc.severity,
    needsReview: inc.match_status === 'needs_review',
    analysed: inc.analysis_status === 'analysed',
    isDemo: inc.is_demo,
  }));
  const categories = Array.from(new Set(incidents.map((i) => i.issue_category))).sort() as IssueCategory[];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Incident log"
        title="Incidents"
        description="Every report, the asset it was linked to, and whether Gemini read it or the rule-based fallback was used."
        actions={
          <Link href="/report" className={buttonPrimary}>
            Report an issue
          </Link>
        }
      />
      <IncidentsExplorer rows={rows} categories={categories} />
    </div>
  );
}
