import { MapPin, Users, Wrench } from 'lucide-react';
import { Card, DemoTag, RiskBadge, ScoreRing, Tag } from '@/components/ui';
import { displayName, titleCase } from '@/lib/format';
import type { AssetInsight } from '@/lib/insights/insights';

/** Asset identity, location, owning team and the headline risk score. */
export function AssetSummaryCard({ insight }: { insight: AssetInsight }) {
  const { asset, risk, recommendation } = insight;
  return (
    <Card className="p-5 sm:p-7" aria-labelledby="asset-title">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Tag>{asset.asset_code}</Tag>
            <Tag>{titleCase(asset.asset_type)}</Tag>
            <DemoTag isDemo={asset.is_demo} />
            <RiskBadge level={asset.criticality} prefix="Importance" size="xs" />
          </div>
          <h1 id="asset-title" className="mt-3 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {displayName(asset.name)}
          </h1>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              {[asset.building, asset.floor, asset.location_detail].filter(Boolean).join(' · ')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4" aria-hidden="true" />
              {recommendation.department}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Wrench className="h-4 w-4" aria-hidden="true" />
              Service every {asset.maintenance_interval_days} days
            </span>
          </div>
        </div>
        <div className="flex items-center gap-5">
          <ScoreRing score={risk.score} level={risk.level} />
          <div>
            <p className="text-xs text-muted">Risk level</p>
            <div className="mt-1">
              <RiskBadge level={risk.level} />
            </div>
            <p className="mt-3 text-xs text-muted">Incidents</p>
            <p className="text-sm text-ink tabular">
              {risk.incidents90d} in 90 days · {risk.incidents30d} in 30 days
            </p>
          </div>
        </div>
      </div>
    </Card>
  );
}
