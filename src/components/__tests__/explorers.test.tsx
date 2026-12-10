// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AssetsExplorer, type AssetRow } from '@/components/AssetsExplorer';
import { IncidentsExplorer, type IncidentRow } from '@/components/IncidentsExplorer';

const row = (over: Partial<AssetRow>): AssetRow => ({
  id: 'a',
  name: 'Water Cooler B2',
  code: 'WC-B2',
  type: 'Water Cooler',
  location: 'Block B · Floor 2',
  isDemo: true,
  score: 72,
  level: 'high',
  priority: 'P2',
  incidents90d: 4,
  recurring: '4x cooling',
  nextFailure: '23 Dec',
  nextFailureNote: 'in 13 days',
  ...over,
});

const rows: AssetRow[] = [
  row({ id: 'a1' }),
  row({ id: 'a2', name: 'Chiller A3', code: 'HVAC-A3', type: 'Hvac', level: 'critical', score: 99, priority: 'P1' }),
  row({
    id: 'a3',
    name: 'Server UPS',
    code: 'UPS-B1',
    type: 'Ups',
    level: 'low',
    score: 12,
    priority: 'P4',
    recurring: null,
    nextFailure: null,
    nextFailureNote: 'needs 3+ failures',
    isDemo: false,
  }),
];

describe('AssetsExplorer', () => {
  it('lists every asset and links to its detail page', () => {
    render(<AssetsExplorer rows={rows} />);
    expect(screen.getByRole('status')).toHaveTextContent('Showing 3 of 3 assets');
    expect(screen.getByRole('link', { name: /Chiller A3/ })).toHaveAttribute('href', '/assets/a2');
    expect(screen.getByText('needs 3+ failures')).toBeInTheDocument();
    expect(screen.getByText('Live')).toBeInTheDocument();
  });

  it('filters by free-text search across name, code and place', () => {
    render(<AssetsExplorer rows={rows} />);
    fireEvent.change(screen.getByLabelText('Search assets'), { target: { value: 'ups-b1' } });
    expect(screen.getByRole('status')).toHaveTextContent('Showing 1 of 3 assets');
    expect(screen.getByText('Server UPS')).toBeInTheDocument();
  });

  it('filters by risk level with pressed-state buttons and shows an empty state', () => {
    render(<AssetsExplorer rows={rows} />);
    const group = screen.getByRole('group', { name: 'Filter by risk level' });
    const critical = within(group).getByRole('button', { name: 'critical' });
    fireEvent.click(critical);
    expect(critical).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('Showing 1 of 3 assets');

    fireEvent.change(screen.getByLabelText('Search assets'), { target: { value: 'nothing-matches' } });
    expect(screen.getByText('No assets match')).toBeInTheDocument();
  });
});

const inc = (over: Partial<IncidentRow>): IncidentRow => ({
  id: 'i',
  date: '9 Dec 2026',
  description: 'Not cooling',
  assetId: 'a1',
  assetName: 'Water Cooler B2',
  category: 'cooling',
  severity: 'high',
  needsReview: false,
  analysed: true,
  isDemo: true,
  ...over,
});

describe('IncidentsExplorer', () => {
  const incidents = [
    inc({ id: 'i1' }),
    inc({ id: 'i2', category: 'electrical', severity: 'low', description: 'Breaker tripped', analysed: false }),
    inc({ id: 'i3', needsReview: true, assetId: null, assetName: null, description: 'Strange smell', isDemo: false }),
  ];

  it('renders an accessible table with AI / fallback labels', () => {
    render(<IncidentsExplorer rows={incidents} categories={['cooling', 'electrical']} />);
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getAllByText('Read by Gemini')).toHaveLength(2);
    expect(screen.getByText('Rule-based fallback')).toBeInTheDocument();
    expect(screen.getByText('Unmatched')).toBeInTheDocument();
  });

  it('combines type, severity and status filters', () => {
    render(<IncidentsExplorer rows={incidents} categories={['cooling', 'electrical']} />);
    fireEvent.change(screen.getByLabelText('Problem type'), { target: { value: 'electrical' } });
    expect(screen.getByRole('status')).toHaveTextContent('Showing 1 of 3 incidents');

    fireEvent.change(screen.getByLabelText('Problem type'), { target: { value: 'all' } });
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'review' } });
    expect(screen.getByText('Strange smell')).toBeInTheDocument();
    expect(screen.queryByText('Breaker tripped')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Severity'), { target: { value: 'critical' } });
    expect(screen.getByText('No incidents match these filters')).toBeInTheDocument();
  });
});
