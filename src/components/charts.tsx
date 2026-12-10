import type { WeeklyBucket } from '@/lib/insights/insights';
import type { FailurePrediction, Incident, MaintenanceRecord, RiskLevel, Severity } from '@/lib/types';
import { formatShortDate } from '@/lib/format';
import { RISK_BG, RISK_HEX, cx } from '@/components/ui';

const SEVERITY_ORDER: Severity[] = ['low', 'medium', 'high', 'critical'];

/** Weekly incident volume, stacked by severity, with an accessible data table. */
export function TrendChart({ data }: { data: WeeklyBucket[] }) {
  const width = 640;
  const height = 180;
  const padBottom = 24;
  const padTop = 8;
  const max = Math.max(1, ...data.map((d) => d.total));
  const slot = width / data.length;
  const barW = Math.min(30, slot * 0.6);
  const plotH = height - padBottom - padTop;
  const gridSteps = Math.min(max, 4);

  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-labelledby="trend-title"
        aria-label={`Incidents per week over the last ${data.length} weeks`}
      >
        <title id="trend-title">Incidents per week over the last {data.length} weeks</title>
        {Array.from({ length: gridSteps + 1 }, (_, i) => {
          const y = padTop + plotH - (i / gridSteps) * plotH;
          return (
            <line
              key={i}
              x1={0}
              x2={width}
              y1={y}
              y2={y}
              stroke="#1f2b42"
              strokeDasharray={i === 0 ? undefined : '3 4'}
            />
          );
        })}
        {data.map((bucket, i) => {
          const x = i * slot + (slot - barW) / 2;
          let yCursor = padTop + plotH;
          return (
            <g key={bucket.weekStart}>
              {SEVERITY_ORDER.map((sev) => {
                const count = bucket.bySeverity[sev];
                if (!count) return null;
                const h = (count / max) * plotH;
                yCursor -= h;
                return (
                  <rect
                    key={sev}
                    x={x}
                    y={yCursor}
                    width={barW}
                    height={Math.max(h - 1.5, 1)}
                    rx={3}
                    fill={RISK_HEX[sev]}
                    opacity={0.9}
                  />
                );
              })}
              {i % 2 === 0 && (
                <text x={x + barW / 2} y={height - 6} textAnchor="middle" fontSize={10} fill="#7d8ba3">
                  {formatShortDate(bucket.weekStart)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {SEVERITY_ORDER.map((sev) => (
          <span key={sev} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={cx('h-2 w-2 rounded-sm', RISK_BG[sev])} />
            {sev[0].toUpperCase() + sev.slice(1)} severity
          </span>
        ))}
      </figcaption>
      <table className="sr-only">
        <caption>Incidents per week</caption>
        <thead>
          <tr>
            <th scope="col">Week starting</th>
            <th scope="col">Incidents</th>
          </tr>
        </thead>
        <tbody>
          {data.map((b) => (
            <tr key={b.weekStart}>
              <td>{formatShortDate(b.weekStart)}</td>
              <td>{b.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Horizontal stacked bar showing how many assets sit at each risk level. */
export function RiskDistributionBar({ counts }: { counts: Record<RiskLevel, number> }) {
  const order: RiskLevel[] = ['critical', 'high', 'medium', 'low'];
  const total = order.reduce((s, l) => s + counts[l], 0) || 1;
  return (
    <div>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
        {order.map((level) =>
          counts[level] ? (
            <div key={level} className={RISK_BG[level]} style={{ width: `${(counts[level] / total) * 100}%` }} />
          ) : null
        )}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {order.map((level) => (
          <div key={level} className="rounded-xl bg-surface-2 px-3 py-2.5">
            <dt className="flex items-center gap-1.5 text-xs text-muted">
              <span aria-hidden="true" className={cx('h-2 w-2 rounded-full', RISK_BG[level])} />
              {level[0].toUpperCase() + level.slice(1)}
            </dt>
            <dd className="mt-0.5 text-xl font-semibold text-ink tabular">{counts[level]}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * Asset history on a time axis: past incidents (dots, coloured by severity),
 * maintenance visits (diamonds), today, and the predicted next-failure window.
 */
export function FailureTimeline({
  incidents,
  maintenanceRecords,
  prediction,
  now,
}: {
  incidents: Incident[];
  maintenanceRecords: MaintenanceRecord[];
  prediction: FailurePrediction;
  now: Date;
}) {
  const width = 720;
  const height = 132;
  const padX = 24;
  const axisY = 70;
  const DAY = 86_400_000;
  const window = prediction.predictedWindow;

  const times = [
    ...incidents.map((i) => new Date(i.reported_at).getTime()),
    ...maintenanceRecords.map((m) => new Date(m.performed_at).getTime()),
    now.getTime(),
  ];
  if (window) times.push(new Date(window.latestAt).getTime());
  const minT = Math.min(...times) - 5 * DAY;
  const maxT = Math.max(...times, now.getTime() + 10 * DAY) + 5 * DAY;
  const x = (t: number) => padX + ((t - minT) / (maxT - minT)) * (width - padX * 2);

  const ticks = 5;
  const nowX = x(now.getTime());

  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-labelledby="timeline-title timeline-desc"
        aria-label="Failure history and predicted next failure"
      >
        <title id="timeline-title">Failure history and predicted next failure</title>
        <desc id="timeline-desc">
          {incidents.length} incidents and {maintenanceRecords.length} maintenance visits plotted over time
          {window
            ? `, with the next failure predicted between ${formatShortDate(window.earliestAt)} and ${formatShortDate(window.latestAt)}`
            : ''}
          .
        </desc>

        {window && (
          <g>
            <rect
              x={x(new Date(window.earliestAt).getTime())}
              y={axisY - 30}
              width={Math.max(4, x(new Date(window.latestAt).getTime()) - x(new Date(window.earliestAt).getTime()))}
              height={60}
              rx={8}
              fill="#38bdf8"
              opacity={0.14}
              stroke="#38bdf8"
              strokeOpacity={0.5}
              strokeDasharray="4 4"
            />
            <line
              x1={x(new Date(window.expectedAt).getTime())}
              x2={x(new Date(window.expectedAt).getTime())}
              y1={axisY - 30}
              y2={axisY + 30}
              stroke="#38bdf8"
              strokeWidth={1.5}
            />
            <text
              x={x(new Date(window.expectedAt).getTime())}
              y={axisY - 36}
              textAnchor="middle"
              fontSize={11}
              fill="#38bdf8"
              fontWeight={600}
            >
              Predicted
            </text>
          </g>
        )}

        <line x1={padX} x2={width - padX} y1={axisY} y2={axisY} stroke="#2c3b58" strokeWidth={2} />

        {Array.from({ length: ticks }, (_, i) => {
          const t = minT + ((maxT - minT) * i) / (ticks - 1);
          return (
            <text
              key={i}
              x={x(t)}
              y={height - 8}
              textAnchor={i === 0 ? 'start' : i === ticks - 1 ? 'end' : 'middle'}
              fontSize={10}
              fill="#7d8ba3"
            >
              {formatShortDate(new Date(t).toISOString())}
            </text>
          );
        })}

        <line x1={nowX} x2={nowX} y1={axisY - 22} y2={axisY + 22} stroke="#e6edf7" strokeWidth={1.5} />
        <text x={nowX} y={axisY + 36} textAnchor="middle" fontSize={11} fill="#e6edf7" fontWeight={600}>
          Today
        </text>

        {maintenanceRecords.map((m) => {
          const mx = x(new Date(m.performed_at).getTime());
          return (
            <rect
              key={m.id}
              x={mx - 5}
              y={axisY + 9}
              width={10}
              height={10}
              transform={`rotate(45 ${mx} ${axisY + 14})`}
              fill="#34d399"
            />
          );
        })}

        {incidents.map((inc) => (
          <circle
            key={inc.id}
            cx={x(new Date(inc.reported_at).getTime())}
            cy={axisY - 12}
            r={6}
            fill={RISK_HEX[inc.severity]}
            stroke="#0e1626"
            strokeWidth={2}
          />
        ))}
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-risk-high" /> Incident (colour = severity)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-2.5 rotate-45 bg-risk-low" /> Maintenance visit
        </span>
        {window && (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="h-2.5 w-4 rounded-sm border border-dashed border-accent bg-accent/20" />{' '}
            Predicted failure window
          </span>
        )}
      </figcaption>
    </figure>
  );
}

/** Simple ranked horizontal bars (e.g. incidents by category). */
export function RankedBars({ items }: { items: Array<{ label: string; value: number }> }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.label}>
          <div className="flex items-center justify-between text-sm">
            <span className="text-ink">{item.label}</span>
            <span className="text-muted tabular">{item.value}</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
            <div className="h-full rounded-full bg-accent" style={{ width: `${(item.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
