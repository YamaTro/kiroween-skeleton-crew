import type { Scenario } from '@skeleton/core';

/**
 * Cascade's architecture presets — pure `@skeleton/core` scenario data.
 * No simulation, layout, or rendering logic lives here (architecture
 * steering rule 3: apps are data, not logic).
 *
 * Every preset declares a fixed seed so its reference cascade is
 * reproducible (spec 03, requirement 1.2). Multi-AZ components are modelled
 * with the core's redundancy groups. Couplings are tuned so that each
 * incident produces a visible, explainable cascade and each mitigation
 * demonstrably contains it (verified in test/).
 */

export interface CascadePreset {
  id: string;
  label: string;
  description: string;
  /** Fixed seed for the preset's reproducible reference cascade. */
  seed: number;
  scenario: Scenario;
}

const threeTierWeb: Scenario = {
  id: 'three-tier-web',
  redundancyFailoverFactor: 0.6,
  nodes: [
    {
      id: 'db-primary',
      label: 'Primary database (AZ A)',
      criticality: 3,
      redundancyGroup: 'db-tier',
      degradeThreshold: 0.6,
      failThreshold: 0.4,
    },
    {
      id: 'db-replica',
      label: 'Database replica (AZ B)',
      criticality: 2,
      redundancyGroup: 'db-tier',
      degradeThreshold: 0.6,
      failThreshold: 0.4,
    },
    {
      id: 'cache-a',
      label: 'Cache node A',
      criticality: 1,
      redundancyGroup: 'cache-tier',
      degradeThreshold: 0.5,
      failThreshold: 0.3,
    },
    {
      id: 'cache-b',
      label: 'Cache node B',
      criticality: 1,
      redundancyGroup: 'cache-tier',
      degradeThreshold: 0.5,
      failThreshold: 0.3,
    },
    {
      id: 'auth',
      label: 'Auth service',
      criticality: 2,
      degradeThreshold: 0.6,
      failThreshold: 0.4,
    },
    {
      id: 'api',
      label: 'Public API gateway',
      criticality: 3,
      degradeThreshold: 0.65,
      failThreshold: 0.5,
    },
    {
      id: 'web',
      label: 'Web frontend',
      criticality: 2,
      degradeThreshold: 0.65,
      failThreshold: 0.5,
    },
    {
      id: 'checkout',
      label: 'Checkout service',
      criticality: 3,
      degradeThreshold: 0.6,
      failThreshold: 0.42,
    },
  ],
  edges: [
    { from: 'db-primary', to: 'auth', coupling: 0.7, delayTicks: 2 },
    { from: 'db-replica', to: 'auth', coupling: 0.3, delayTicks: 2 },
    { from: 'cache-a', to: 'auth', coupling: 0.5, delayTicks: 1 },
    { from: 'auth', to: 'api', coupling: 0.5, delayTicks: 1 },
    { from: 'db-primary', to: 'api', coupling: 0.15, delayTicks: 1 },
    { from: 'db-replica', to: 'api', coupling: 0.1, delayTicks: 1 },
    { from: 'cache-a', to: 'api', coupling: 0.1, delayTicks: 1 },
    { from: 'cache-b', to: 'api', coupling: 0.05, delayTicks: 1 },
    { from: 'api', to: 'web', coupling: 0.9, delayTicks: 2 },
    { from: 'api', to: 'checkout', coupling: 0.3, delayTicks: 1 },
    { from: 'db-primary', to: 'checkout', coupling: 0.6, delayTicks: 2 },
    { from: 'db-replica', to: 'checkout', coupling: 0.4, delayTicks: 2 },
  ],
};

const eventPipeline: Scenario = {
  id: 'event-pipeline',
  redundancyFailoverFactor: 0.6,
  nodes: [
    {
      id: 'ingest',
      label: 'Ingest gateway',
      criticality: 3,
      degradeThreshold: 0.6,
      failThreshold: 0.45,
    },
    {
      id: 'queue-a',
      label: 'Event queue A (AZ A)',
      criticality: 2,
      redundancyGroup: 'queue-tier',
      degradeThreshold: 0.6,
      failThreshold: 0.45,
    },
    {
      id: 'queue-b',
      label: 'Event queue B (AZ B)',
      criticality: 2,
      redundancyGroup: 'queue-tier',
      degradeThreshold: 0.6,
      failThreshold: 0.45,
    },
    {
      id: 'enrich',
      label: 'Enrichment service',
      criticality: 2,
      degradeThreshold: 0.6,
      failThreshold: 0.45,
    },
    {
      id: 'processor',
      label: 'Stream processor',
      criticality: 3,
      degradeThreshold: 0.65,
      failThreshold: 0.6,
    },
    {
      id: 'tsdb-primary',
      label: 'Timeseries primary (AZ A)',
      criticality: 3,
      redundancyGroup: 'tsdb-tier',
      degradeThreshold: 0.6,
      failThreshold: 0.4,
    },
    {
      id: 'tsdb-replica',
      label: 'Timeseries replica (AZ B)',
      criticality: 1,
      redundancyGroup: 'tsdb-tier',
      degradeThreshold: 0.6,
      failThreshold: 0.4,
    },
    {
      id: 'notifier',
      label: 'Notification service',
      criticality: 2,
      degradeThreshold: 0.6,
      failThreshold: 0.42,
    },
    {
      id: 'dashboard',
      label: 'Live dashboard',
      criticality: 1,
      degradeThreshold: 0.7,
      failThreshold: 0.5,
    },
  ],
  edges: [
    { from: 'ingest', to: 'queue-a', coupling: 0.7, delayTicks: 1 },
    { from: 'ingest', to: 'queue-b', coupling: 0.5, delayTicks: 1 },
    { from: 'ingest', to: 'enrich', coupling: 0.4, delayTicks: 1 },
    { from: 'queue-a', to: 'processor', coupling: 0.2, delayTicks: 1 },
    { from: 'queue-b', to: 'processor', coupling: 0.15, delayTicks: 1 },
    { from: 'enrich', to: 'processor', coupling: 0.5, delayTicks: 1 },
    { from: 'processor', to: 'notifier', coupling: 0.6, delayTicks: 1 },
    { from: 'processor', to: 'dashboard', coupling: 0.3, delayTicks: 1 },
    { from: 'tsdb-primary', to: 'notifier', coupling: 0.2, delayTicks: 2 },
    { from: 'tsdb-replica', to: 'notifier', coupling: 0.15, delayTicks: 2 },
    { from: 'tsdb-primary', to: 'dashboard', coupling: 0.8, delayTicks: 1 },
    { from: 'tsdb-replica', to: 'dashboard', coupling: 0.5, delayTicks: 1 },
  ],
};

const paymentPlatform: Scenario = {
  id: 'payment-platform',
  redundancyFailoverFactor: 0.6,
  nodes: [
    {
      id: 'ledger-primary',
      label: 'Ledger primary (AZ A)',
      criticality: 3,
      redundancyGroup: 'ledger-tier',
      degradeThreshold: 0.6,
      failThreshold: 0.4,
    },
    {
      id: 'ledger-replica',
      label: 'Ledger replica (AZ B)',
      criticality: 2,
      redundancyGroup: 'ledger-tier',
      degradeThreshold: 0.6,
      failThreshold: 0.4,
    },
    {
      id: 'fraud',
      label: 'Fraud scoring service',
      criticality: 3,
      degradeThreshold: 0.6,
      failThreshold: 0.45,
    },
    {
      id: 'payment-api',
      label: 'Payment API',
      criticality: 3,
      degradeThreshold: 0.65,
      failThreshold: 0.5,
    },
    {
      id: 'payouts',
      label: 'Payout gateway',
      criticality: 3,
      degradeThreshold: 0.6,
      failThreshold: 0.42,
    },
    {
      id: 'settlement',
      label: 'Settlement worker',
      criticality: 2,
      degradeThreshold: 0.6,
      failThreshold: 0.45,
    },
    {
      id: 'reconcile',
      label: 'Reconciliation job',
      criticality: 1,
      degradeThreshold: 0.65,
      failThreshold: 0.5,
    },
    {
      id: 'merchant-web',
      label: 'Merchant dashboard',
      criticality: 2,
      degradeThreshold: 0.7,
      failThreshold: 0.5,
    },
  ],
  edges: [
    { from: 'ledger-primary', to: 'fraud', coupling: 0.5, delayTicks: 1 },
    { from: 'ledger-replica', to: 'fraud', coupling: 0.3, delayTicks: 1 },
    { from: 'fraud', to: 'payment-api', coupling: 0.5, delayTicks: 1 },
    { from: 'ledger-primary', to: 'payment-api', coupling: 0.2, delayTicks: 2 },
    { from: 'ledger-replica', to: 'payment-api', coupling: 0.15, delayTicks: 2 },
    { from: 'payment-api', to: 'payouts', coupling: 0.4, delayTicks: 1 },
    { from: 'fraud', to: 'payouts', coupling: 0.3, delayTicks: 1 },
    { from: 'ledger-primary', to: 'payouts', coupling: 0.3, delayTicks: 2 },
    { from: 'ledger-replica', to: 'payouts', coupling: 0.2, delayTicks: 2 },
    { from: 'payment-api', to: 'merchant-web', coupling: 0.9, delayTicks: 1 },
    { from: 'ledger-primary', to: 'settlement', coupling: 0.8, delayTicks: 2 },
    { from: 'ledger-replica', to: 'settlement', coupling: 0.5, delayTicks: 2 },
    { from: 'ledger-primary', to: 'reconcile', coupling: 0.7, delayTicks: 1 },
    { from: 'ledger-replica', to: 'reconcile', coupling: 0.4, delayTicks: 1 },
  ],
};

export const PRESETS: readonly CascadePreset[] = [
  {
    id: 'three-tier-web',
    label: 'Three-Tier Web',
    description:
      'A classic web stack: multi-AZ database and cache tiers behind an auth service and a public API gateway.',
    seed: 1101,
    scenario: threeTierWeb,
  },
  {
    id: 'event-pipeline',
    label: 'Event Pipeline',
    description:
      'An asynchronous pipeline: ingest gateway, redundant queue tier, enrichment, stream processor, and a timeseries store.',
    seed: 2202,
    scenario: eventPipeline,
  },
  {
    id: 'payment-platform',
    label: 'Payment Platform',
    description:
      'A payments path: ledger tier, fraud scoring, payment API, payouts, settlement, and reconciliation.',
    seed: 3303,
    scenario: paymentPlatform,
  },
];

export function presetById(id: string): CascadePreset | undefined {
  return PRESETS.find((p) => p.id === id);
}
