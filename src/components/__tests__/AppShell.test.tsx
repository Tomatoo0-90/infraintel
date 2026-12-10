// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ usePathname: () => '/assets/abc' }));

import { AppShell } from '@/components/AppShell';

describe('AppShell', () => {
  it('marks the current section in the navigation and shows the data source', () => {
    render(
      <AppShell dataMode="demo_local">
        <p>child content</p>
      </AppShell>
    );
    const navs = screen.getAllByRole('navigation', { name: 'Main' });
    for (const nav of navs) {
      expect(within(nav).getByRole('link', { name: /Assets/ })).toHaveAttribute('aria-current', 'page');
      expect(within(nav).getByRole('link', { name: /Command Center/ })).not.toHaveAttribute('aria-current');
    }
    expect(screen.getByText('Built-in demo store')).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveTextContent('child content');
  });
});
