// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AssetDetailPage from '@/app/assets/[id]/page';
import AssetsPage from '@/app/assets/page';
import HowItWorksPage from '@/app/how-it-works/page';
import IncidentsPage from '@/app/incidents/page';
import NotFound from '@/app/not-found';
import CommandCenterPage from '@/app/page';
import { invalidateDataCache } from '@/lib/db/repository';

const WATER_COOLER_ID = '11111111-1111-4111-8111-111111111101';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

// Integration tests: real demo data -> real analytics -> rendered server components.
describe('server-rendered pages (built-in demo store)', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', '');
    invalidateDataCache();
  });

  it('Command Center ranks assets needing attention and shows every section', async () => {
    render(await CommandCenterPage());
    expect(screen.getByRole('heading', { level: 1, name: 'Infrastructure health at a glance' })).toBeInTheDocument();
    const attention = screen.getByRole('region', { name: 'Needs attention this week' });
    const items = within(attention)
      .getAllByRole('listitem')
      .filter((li) => li.closest('ol'));
    expect(items.length).toBeGreaterThan(0);
    for (const name of ['Incident trend', 'Asset risk mix', 'Predicted failures', 'Triage queue']) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument();
    }
    expect(screen.getByText(/Track record: re-run on/)).toBeInTheDocument();
  });

  it('Assets page lists every demo asset', async () => {
    render(await AssetsPage());
    expect(screen.getByRole('status')).toHaveTextContent(/Showing 5 of 5 assets/);
  });

  it('Asset page explains the score, prediction accuracy and failed repairs', async () => {
    render(await AssetDetailPage({ params: Promise.resolve({ id: WATER_COOLER_ID }) }));
    expect(screen.getByRole('heading', { level: 1, name: 'Water Cooler B2-01' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Why this score' })).toBeInTheDocument();
    expect(screen.getByText(/How accurate has this been/)).toBeInTheDocument();
    expect(screen.getAllByText('Did not hold').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /Draft work order/ })).toBeInTheDocument();
  });

  it('Asset page returns 404 for unknown assets', async () => {
    await expect(AssetDetailPage({ params: Promise.resolve({ id: 'missing' }) })).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('Incidents, How it works and 404 pages render their headings', async () => {
    const { unmount } = render(await IncidentsPage());
    expect(screen.getByRole('heading', { level: 1, name: 'Incidents' })).toBeInTheDocument();
    unmount();
    const how = render(await HowItWorksPage());
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/How INFRAINTEL turns complaints/);
    expect(screen.getByText('Past failures re-predicted')).toBeInTheDocument();
    how.unmount();
    render(<NotFound />);
    expect(screen.getByRole('link', { name: 'Back to Command Center' })).toHaveAttribute('href', '/');
  });
});
