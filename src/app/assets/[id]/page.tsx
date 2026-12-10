import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { ActivityLog } from '@/components/asset/ActivityLog';
import { AssetSummaryCard } from '@/components/asset/AssetSummaryCard';
import { PredictionCard } from '@/components/asset/PredictionCard';
import { RecommendationCard } from '@/components/asset/RecommendationCard';
import { RepairHistoryCard } from '@/components/asset/RepairHistoryCard';
import { ScoreBreakdownCard } from '@/components/asset/ScoreBreakdownCard';
import { FailureTimeline } from '@/components/charts';
import { Card, EmptyState, SectionHeader } from '@/components/ui';
import { getAllData, getAssetBundle } from '@/lib/db/repository';
import { displayName } from '@/lib/format';
import { buildAssetInsights, draftWorkOrder } from '@/lib/insights/insights';

/** Re-rendered at most every 30 s; new reports trigger an immediate refresh. */
export const revalidate = 30;

/** Pre-render known assets at build time; new assets are rendered on first visit. */
export async function generateStaticParams(): Promise<Array<{ id: string }>> {
  const { assets } = await getAllData();
  return assets.map((a) => ({ id: a.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { asset } = await getAssetBundle(id);
  return { title: asset ? displayName(asset.name) : 'Asset not found' };
}

export default async function AssetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { asset, incidents, maintenanceRecords } = await getAssetBundle(id);
  if (!asset) notFound();

  const now = new Date();
  const [insight] = buildAssetInsights([asset], incidents, maintenanceRecords, now);

  return (
    <div className="space-y-6">
      <Link href="/assets" className="no-print inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All assets
      </Link>

      <AssetSummaryCard insight={insight} />
      <RecommendationCard recommendation={insight.recommendation} workOrder={draftWorkOrder(insight, now)} />

      <Card className="p-5 sm:p-6" aria-labelledby="timeline-heading">
        <SectionHeader
          id="timeline-heading"
          title="Failure history and prediction"
          description="Each dot is a reported failure. The shaded band is when the next one is statistically most likely."
        />
        {incidents.length === 0 && maintenanceRecords.length === 0 ? (
          <EmptyState title="No history yet" description="Reports for this asset will appear here." />
        ) : (
          <FailureTimeline
            incidents={incidents}
            maintenanceRecords={maintenanceRecords}
            prediction={insight.prediction}
            now={now}
          />
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <ScoreBreakdownCard risk={insight.risk} />
        <PredictionCard prediction={insight.prediction} backtest={insight.backtest} now={now} />
      </div>

      <RepairHistoryCard repairs={insight.repairs} />
      <ActivityLog incidents={incidents} maintenanceRecords={maintenanceRecords} />
    </div>
  );
}
