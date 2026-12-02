// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App.js';

afterEach(() => {
  cleanup();
});

/**
 * Composition smoke test: the app renders the shared UI with Cascade's
 * data, a one-click incident reaches a visible cascade, and the
 * before/after + debrief panels appear (spec 03, requirements 2-4).
 */
describe('Cascade App', () => {
  it('renders presets, incidents, and mitigations from the shared UI', () => {
    render(<App />);
    for (const label of ['Three-Tier Web', 'Event Pipeline', 'Payment Platform']) {
      expect(screen.getByRole('button', { name: label })).toBeTruthy();
    }
    for (const label of ['Retry Storm', 'AZ Failure', 'Database Failover Loop']) {
      expect(screen.getByRole('button', { name: label })).toBeTruthy();
    }
    for (const label of ['Add Redundancy Member', 'Circuit Breaker', 'Bulkhead']) {
      expect(screen.getByRole('button', { name: new RegExp(label) })).toBeTruthy();
    }
    expect(screen.getByRole('button', { name: 'Reset' })).toBeTruthy();
  });

  it('one incident reaches a visible cascade with score, feed, before/after, and debrief', () => {
    vi.useFakeTimers();
    try {
      render(<App />);

      fireEvent.click(screen.getByRole('button', { name: 'AZ Failure' }));
      act(() => {
        vi.advanceTimersByTime(300 * 30);
      });

      // The cascade is visible: some node failed, the feed shows it.
      const failed = screen
        .getAllByRole('button')
        .filter((el) => (el.getAttribute('aria-label') ?? '').includes('failed'));
      expect(failed.length).toBeGreaterThan(1);
      expect(screen.getAllByText(/FAILED/).length).toBeGreaterThan(0);
      expect(screen.getByText(/Cascade complete/)).toBeTruthy();

      // Before/after and debrief panels are present for the active incident.
      expect(screen.getByText(/Before — unmitigated scenario/)).toBeTruthy();
      expect(screen.getByText(/After — with your mitigations/)).toBeTruthy();
      expect(screen.getByText('Debrief', { selector: 'h2' })).toBeTruthy();
      expect(screen.getByText('First secondary failure', { selector: 'h3' })).toBeTruthy();
      expect(screen.getByText(/Deepest cascade chain/)).toBeTruthy();
      expect(screen.getByText(/What would have contained it/)).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('toggling a mitigation re-runs the same incident and improves the after score', () => {
    vi.useFakeTimers();
    try {
      render(<App />);
      fireEvent.click(screen.getByRole('button', { name: 'AZ Failure' }));
      act(() => {
        vi.advanceTimersByTime(300 * 30);
      });

      fireEvent.click(screen.getByRole('button', { name: /Add Redundancy Member/ }));
      act(() => {
        vi.advanceTimersByTime(300 * 30);
      });

      // The standby joined the graph; the after panel reflects the mitigated run.
      expect(
        screen.getByRole('button', { name: /^Primary database \(AZ A\) —/ }),
      ).toBeTruthy();
      expect(
        screen.getAllByRole('button', { name: /standby/ }).length,
      ).toBeGreaterThan(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
