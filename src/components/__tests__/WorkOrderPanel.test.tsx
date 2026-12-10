// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WorkOrderPanel } from '@/components/WorkOrderPanel';
import type { WorkOrderDraft } from '@/lib/insights/insights';

const draft: WorkOrderDraft = {
  id: 'WO-WC-B2-20261210',
  title: 'Repeated failure - investigate the root cause: Water Cooler B2',
  assetName: '[DEMO] Water Cooler B2',
  assetCode: 'WC-B2',
  location: 'Block B, Floor 2',
  priority: 'P1',
  department: 'Plumbing & Water Systems',
  dueBy: '2026-12-12T00:00:00.000Z',
  scope: ['Inspect the cooling circuit'],
  evidence: ['4 cooling failures in the last 90 days'],
  relatedIncidentIds: ['i1'],
  status: 'draft_pending_approval',
  createdAt: '2026-12-10T00:00:00.000Z',
};

describe('WorkOrderPanel', () => {
  afterEach(() => vi.useRealTimers());

  it('starts collapsed and reveals the full draft on demand', () => {
    render(<WorkOrderPanel draft={draft} />);
    const open = screen.getByRole('button', { name: /Draft work order/ });
    expect(open).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(open);
    expect(screen.getByText(draft.id)).toBeInTheDocument();
    expect(screen.getByText('Inspect the cooling circuit')).toBeInTheDocument();
    expect(screen.getByText(/must review and approve/)).toBeInTheDocument();
  });

  it('copies a plain-text version and confirms it to screen readers', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<WorkOrderPanel draft={draft} />);
    fireEvent.click(screen.getByRole('button', { name: /Draft work order/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Copy as text/ }));
    });
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining('WORK ORDER DRAFT WO-WC-B2-20261210 (pending approval)')
    );
    expect(screen.getByRole('status')).toHaveTextContent('Work order copied to clipboard');
  });

  it('can be closed again', () => {
    render(<WorkOrderPanel draft={draft} />);
    fireEvent.click(screen.getByRole('button', { name: /Draft work order/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('button', { name: /Draft work order/ })).toBeInTheDocument();
  });
});
