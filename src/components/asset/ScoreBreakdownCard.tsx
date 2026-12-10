import { Card, Meter, SectionHeader } from '@/components/ui';
import { getRiskLevel } from '@/lib/risk/calculateRisk';
import type { RiskAssessment } from '@/lib/types';

const FACTOR_HELP: Record<string, string> = {
  frequency: 'How often it has been reported recently.',
  severity: 'How serious those reports were.',
  recurrence: 'Whether the same kind of failure keeps coming back.',
  maintenance_criticality: 'Overdue servicing plus how important the asset is.',
};

/** Shows the four factors that add up to the risk score, so anyone can verify it. */
export function ScoreBreakdownCard({ risk }: { risk: RiskAssessment }) {
  return (
    <Card className="p-5 sm:p-6" aria-labelledby="factors-heading">
      <SectionHeader
        id="factors-heading"
        title="Why this score"
        description="The score is plain arithmetic over four factors, so anyone can check it."
      />
      <ul className="space-y-5">
        {risk.factors.map((f) => (
          <li key={f.key}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm font-medium text-ink">{f.label}</span>
              <span className="text-sm text-muted tabular">
                <span className="font-semibold text-ink">{f.points}</span> / {f.maxPoints}
              </span>
            </div>
            <p className="mb-2 mt-0.5 text-xs text-faint">{FACTOR_HELP[f.key]}</p>
            <Meter
              value={f.points}
              max={f.maxPoints}
              level={getRiskLevel((f.points / f.maxPoints) * 100)}
              label={f.label}
            />
            <p className="mt-1.5 text-xs text-muted">{f.detail}</p>
          </li>
        ))}
      </ul>
      <p className="mt-5 border-t border-line pt-4 text-xs text-muted">
        Total {risk.factors.map((f) => f.points).join(' + ')} ={' '}
        <span className="font-semibold text-ink">{risk.score}</span>. Levels: 0-24 low, 25-49 medium, 50-74 high, 75-100
        critical.
      </p>
    </Card>
  );
}
