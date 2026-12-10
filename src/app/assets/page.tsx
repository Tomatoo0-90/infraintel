import type { Metadata } from 'next';
import { AssetsExplorer, type AssetRow } from '@/components/AssetsExplorer';
import { PageHeader } from '@/components/ui';
import { getAllData } from '@/lib/db/repository';
import { displayName, formatShortDate, relativeDays, titleCase } from '@/lib/format';
import { buildAssetInsights } from '@/lib/insights/insights';

/** Re-rendered at most every 30 s; new reports trigger an immediate refresh. */
export const revalidate = 30;
export const metadata: Metadata = { title: 'Assets' };

export default async function AssetsPage() {
  const { assets, incidents, maintenanceRecords } = await getAllData();
  const now = new Date();
  const insights = buildAssetInsights(assets, incidents, maintenanceRecords, now);

  const rows: AssetRow[] = insights.map(({ asset, risk, prediction, recommendation }) => {
    const top = risk.recurringCategories[0];
    return {
      id: asset.id,
      name: displayName(asset.name),
      code: asset.asset_code,
      type: titleCase(asset.asset_type),
      location: `${asset.building} · ${asset.floor}`,
      isDemo: asset.is_demo,
      score: risk.score,
      level: risk.level,
      priority: recommendation.priority,
      incidents90d: risk.incidents90d,
      recurring: top && top.count >= 3 ? `${top.count}x ${top.category}` : null,
      nextFailure: prediction.predictedWindow ? formatShortDate(prediction.predictedWindow.expectedAt) : null,
      nextFailureNote: prediction.predictedWindow
        ? relativeDays(prediction.predictedWindow.expectedAt, now)
        : 'needs 3+ failures',
    };
  });

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Asset intelligence"
        title="Assets"
        description="Every water cooler, lift, chiller and generator with its live risk score, priority and predicted next failure. Sorted by risk."
      />
      <AssetsExplorer rows={rows} />
    </div>
  );
}
