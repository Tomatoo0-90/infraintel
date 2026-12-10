// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ReportIncidentPage from '@/app/report/page';

const okResponse = {
  ok: true,
  extractionError: null,
  incident: {
    id: 'new-1',
    asset_id: 'a1',
    reported_at: '2026-12-10T00:00:00.000Z',
    reporter_name: null,
    raw_description: 'Water cooler not cooling',
    summary: null,
    extracted_building: 'Block B',
    extracted_floor: 'Floor 2',
    extracted_asset_type: 'water_cooler',
    issue_category: 'cooling',
    severity: 'high',
    analysis_status: 'analysed',
    match_status: 'matched',
    match_reason: 'Matched [DEMO] Water Cooler B2-01',
    is_demo: false,
    created_at: '2026-12-10T00:00:00.000Z',
  },
  match: {
    matchedAssetId: 'a1',
    confidence: 'high',
    matchStatus: 'matched',
    needsReview: false,
    reason: 'Matched [DEMO] Water Cooler B2-01 via building, floor and type.',
    candidates: [
      { assetId: 'a1', assetName: '[DEMO] Water Cooler B2-01', score: 100, matchedSignals: ['building:Block B'] },
    ],
  },
};

describe('Report an issue page', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('blocks too-short reports with an accessible error and no request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    render(<ReportIncidentPage />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Submit report/ }));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('at least 10 characters');
    expect(screen.getByLabelText(/Describe the problem/)).toHaveAttribute('aria-invalid', 'true');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fills an example, submits it, and explains what happened', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => okResponse });
    vi.stubGlobal('fetch', fetchMock);
    render(<ReportIncidentPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Water cooler' }));
    expect((screen.getByLabelText(/Describe the problem/) as HTMLTextAreaElement).value).toMatch(/water cooler/i);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Submit report/ }));
    });
    expect(fetchMock).toHaveBeenCalledWith('/api/incidents', expect.objectContaining({ method: 'POST' }));
    expect(await screen.findByRole('heading', { name: /Report saved/ })).toBeInTheDocument();
    expect(screen.getByText('Read by Gemini')).toBeInTheDocument();
    expect(screen.getByText('Confident match')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /See the asset/ })).toHaveAttribute('href', '/assets/a1');
    expect(screen.queryByText(/\[DEMO\]/)).not.toBeInTheDocument();
  });

  it('shows the server validation message when the API rejects the report', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({
          ok: false,
          error: 'Invalid',
          fieldErrors: { rawDescription: ['Description is too vague.'] },
        }),
      })
    );
    render(<ReportIncidentPage />);
    fireEvent.change(screen.getByLabelText(/Describe the problem/), {
      target: { value: 'Something is broken somewhere' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Submit report/ }));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Description is too vague.');
  });

  it('reports network failures without losing the text', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    render(<ReportIncidentPage />);
    fireEvent.change(screen.getByLabelText(/Describe the problem/), {
      target: { value: 'Lift stuck on Block A floor 1' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Submit report/ }));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Network problem');
    expect((screen.getByLabelText(/Describe the problem/) as HTMLTextAreaElement).value).toBe(
      'Lift stuck on Block A floor 1'
    );
  });
});
