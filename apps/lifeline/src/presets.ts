import type { Scenario } from '@skeleton/core';

/**
 * Lifeline's city presets — pure `@skeleton/core` scenario data
 * (architecture steering rule 3: apps are data, not logic).
 *
 * Every preset declares a fixed seed so its reference cascade is reproducible
 * (spec 04, requirement 1.1). The two cities model the cross-domain
 * dependencies the requirements name: pumps and treatment depend on power,
 * hospitals depend on power + water + road access, telecom depends on power,
 * rail depends on power + signalling + road. Redundancy groups model the
 * plausible failover pairs (grid feeds, emergency wells).
 *
 * Couplings and thresholds are tuned so each disaster produces a visible,
 * explainable cascade on its matching preset (and a meaningful one on the
 * other preset), and so each preparedness measure demonstrably saves
 * lifelines (verified empirically in test/).
 */

export interface LifelinePreset {
  id: string;
  label: string;
  description: string;
  /** Fixed seed for the preset's reproducible reference cascade. */
  seed: number;
  scenario: Scenario;
}

const coastalCity: Scenario = {
  id: 'coastal-city',
  redundancyFailoverFactor: 0.55,
  nodes: [
    {
      id: 'plant-a',
      label: 'Harbour power plant',
      criticality: 3,
      redundancyGroup: 'power-feed',
      degradeThreshold: 0.6,
      failThreshold: 0.45,
    },
    {
      id: 'plant-b',
      label: 'Riverside gas plant',
      criticality: 2,
      redundancyGroup: 'power-feed',
      degradeThreshold: 0.6,
      failThreshold: 0.45,
    },
    {
      id: 'substation',
      label: 'Transmission substation',
      criticality: 3,
      degradeThreshold: 0.6,
      failThreshold: 0.45,
    },
    {
      id: 'water-works',
      label: 'Water treatment works',
      criticality: 3,
      degradeThreshold: 0.65,
      failThreshold: 0.45,
    },
    {
      id: 'pump-north',
      label: 'North pumping station',
      criticality: 2,
      degradeThreshold: 0.6,
      failThreshold: 0.4,
    },
    {
      id: 'pump-south',
      label: 'South pumping station',
      criticality: 2,
      degradeThreshold: 0.6,
      failThreshold: 0.4,
    },
    {
      id: 'water-north',
      label: 'North district supply',
      criticality: 2,
      degradeThreshold: 0.6,
      failThreshold: 0.4,
    },
    {
      id: 'water-south',
      label: 'South district supply',
      criticality: 2,
      degradeThreshold: 0.6,
      failThreshold: 0.4,
    },
    {
      id: 'road-bridge',
      label: 'Harbour road bridge',
      criticality: 3,
      degradeThreshold: 0.7,
      failThreshold: 0.5,
    },
    {
      id: 'hospital-a',
      label: 'Harbour General Hospital',
      criticality: 3,
      degradeThreshold: 0.6,
      failThreshold: 0.38,
    },
    {
      id: 'hospital-b',
      label: 'Cliffside Clinic',
      criticality: 2,
      degradeThreshold: 0.6,
      failThreshold: 0.35,
    },
    {
      id: 'telecom',
      label: 'City telecom exchange',
      criticality: 2,
      degradeThreshold: 0.6,
      failThreshold: 0.45,
    },
    {
      id: 'rail',
      label: 'Coastal rail line',
      criticality: 2,
      degradeThreshold: 0.6,
      failThreshold: 0.4,
    },
  ],
  edges: [
    { from: 'plant-a', to: 'substation', coupling: 0.6, delayTicks: 2 },
    { from: 'plant-b', to: 'substation', coupling: 0.6, delayTicks: 2 },
    { from: 'substation', to: 'water-works', coupling: 0.85, delayTicks: 2 },
    { from: 'substation', to: 'pump-north', coupling: 0.75, delayTicks: 1 },
    { from: 'substation', to: 'pump-south', coupling: 0.75, delayTicks: 1 },
    { from: 'water-works', to: 'pump-north', coupling: 0.45, delayTicks: 1 },
    { from: 'water-works', to: 'pump-south', coupling: 0.45, delayTicks: 1 },
    { from: 'pump-north', to: 'water-north', coupling: 0.65, delayTicks: 1 },
    { from: 'water-works', to: 'water-north', coupling: 0.35, delayTicks: 1 },
    { from: 'pump-south', to: 'water-south', coupling: 0.65, delayTicks: 1 },
    { from: 'water-works', to: 'water-south', coupling: 0.35, delayTicks: 1 },
    { from: 'substation', to: 'hospital-a', coupling: 0.4, delayTicks: 1 },
    { from: 'water-north', to: 'hospital-a', coupling: 0.4, delayTicks: 1 },
    { from: 'road-bridge', to: 'hospital-a', coupling: 0.2, delayTicks: 1 },
    { from: 'substation', to: 'hospital-b', coupling: 0.35, delayTicks: 1 },
    { from: 'water-south', to: 'hospital-b', coupling: 0.35, delayTicks: 1 },
    { from: 'road-bridge', to: 'hospital-b', coupling: 0.3, delayTicks: 1 },
    { from: 'substation', to: 'telecom', coupling: 0.8, delayTicks: 2 },
    { from: 'substation', to: 'rail', coupling: 0.5, delayTicks: 1 },
    { from: 'telecom', to: 'rail', coupling: 0.25, delayTicks: 1 },
    { from: 'road-bridge', to: 'rail', coupling: 0.25, delayTicks: 1 },
  ],
};

const riverTown: Scenario = {
  id: 'river-town',
  redundancyFailoverFactor: 0.55,
  nodes: [
    {
      id: 'grid',
      label: 'Town power grid',
      criticality: 3,
      redundancyGroup: 'town-power',
      degradeThreshold: 0.6,
      failThreshold: 0.45,
    },
    {
      id: 'backup-gen',
      label: 'Municipal backup generator',
      criticality: 2,
      redundancyGroup: 'town-power',
      degradeThreshold: 0.6,
      failThreshold: 0.45,
    },
    {
      id: 'river-intake',
      label: 'River intake works',
      criticality: 3,
      redundancyGroup: 'water-source',
      degradeThreshold: 0.65,
      failThreshold: 0.45,
    },
    {
      id: 'well-field',
      label: 'Emergency well field',
      criticality: 2,
      redundancyGroup: 'water-source',
      degradeThreshold: 0.65,
      failThreshold: 0.45,
    },
    {
      id: 'treatment',
      label: 'Water treatment plant',
      criticality: 3,
      degradeThreshold: 0.65,
      failThreshold: 0.45,
    },
    {
      id: 'pump-main',
      label: 'Main pumping station',
      criticality: 3,
      degradeThreshold: 0.6,
      failThreshold: 0.35,
    },
    {
      id: 'pump-hill',
      label: 'Hilltop reservoir station',
      criticality: 2,
      degradeThreshold: 0.55,
      failThreshold: 0.4,
    },
    {
      id: 'water-north',
      label: 'North bank supply',
      criticality: 2,
      degradeThreshold: 0.6,
      failThreshold: 0.45,
    },
    {
      id: 'water-south',
      label: 'South bank supply',
      criticality: 2,
      degradeThreshold: 0.6,
      failThreshold: 0.45,
    },
    {
      id: 'bridge',
      label: 'Old town bridge',
      criticality: 3,
      degradeThreshold: 0.7,
      failThreshold: 0.5,
    },
    {
      id: 'river-road',
      label: 'Levee road',
      criticality: 2,
      degradeThreshold: 0.7,
      failThreshold: 0.5,
    },
    {
      id: 'clinic',
      label: 'North bank clinic',
      criticality: 2,
      degradeThreshold: 0.6,
      failThreshold: 0.35,
    },
    {
      id: 'shelter',
      label: 'Flood evacuation shelter',
      criticality: 2,
      degradeThreshold: 0.6,
      failThreshold: 0.4,
    },
    {
      id: 'telecom',
      label: 'Town telecom exchange',
      criticality: 1,
      degradeThreshold: 0.6,
      failThreshold: 0.45,
    },
    {
      id: 'rail',
      label: 'Town rail halt',
      criticality: 1,
      degradeThreshold: 0.6,
      failThreshold: 0.4,
    },
  ],
  edges: [
    { from: 'grid', to: 'pump-main', coupling: 0.7, delayTicks: 1 },
    { from: 'treatment', to: 'pump-main', coupling: 0.3, delayTicks: 1 },
    { from: 'grid', to: 'pump-hill', coupling: 0.65, delayTicks: 1 },
    { from: 'treatment', to: 'pump-hill', coupling: 0.35, delayTicks: 1 },
    { from: 'river-intake', to: 'treatment', coupling: 0.6, delayTicks: 1 },
    { from: 'well-field', to: 'treatment', coupling: 0.4, delayTicks: 1 },
    { from: 'pump-main', to: 'water-north', coupling: 0.6, delayTicks: 1 },
    { from: 'treatment', to: 'water-north', coupling: 0.4, delayTicks: 1 },
    { from: 'pump-hill', to: 'water-south', coupling: 0.6, delayTicks: 1 },
    { from: 'treatment', to: 'water-south', coupling: 0.4, delayTicks: 1 },
    { from: 'grid', to: 'clinic', coupling: 0.3, delayTicks: 1 },
    { from: 'water-north', to: 'clinic', coupling: 0.5, delayTicks: 1 },
    { from: 'bridge', to: 'clinic', coupling: 0.25, delayTicks: 1 },
    { from: 'grid', to: 'shelter', coupling: 0.35, delayTicks: 1 },
    { from: 'water-south', to: 'shelter', coupling: 0.4, delayTicks: 1 },
    { from: 'river-road', to: 'shelter', coupling: 0.25, delayTicks: 1 },
    { from: 'grid', to: 'telecom', coupling: 0.8, delayTicks: 2 },
    { from: 'grid', to: 'rail', coupling: 0.5, delayTicks: 1 },
    { from: 'bridge', to: 'rail', coupling: 0.3, delayTicks: 1 },
  ],
};

export const PRESETS: readonly LifelinePreset[] = [
  {
    id: 'coastal-city',
    label: 'Coastal City',
    description:
      'A port city: two power plants feed the transmission substation; water works and pumping stations supply two districts; two hospitals, telecom, rail, and the harbour road bridge.',
    seed: 4404,
    scenario: coastalCity,
  },
  {
    id: 'river-town',
    label: 'River Town',
    description:
      'A riverside town: grid and backup generator, river intake backed by an emergency well field, a main and a hilltop pumping station, north and south bank supplies, a clinic and a flood shelter.',
    seed: 5505,
    scenario: riverTown,
  },
];

export function presetById(id: string): LifelinePreset | undefined {
  return PRESETS.find((p) => p.id === id);
}
