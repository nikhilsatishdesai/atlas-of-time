import type { HistoricalMode } from '../../types/history';

export const MODE_LABELS: Record<HistoricalMode, string> = {
  civilisations: 'Civilisations',
  trade: 'Trade',
  conflict: 'Conflict',
  ideas: 'Ideas',
  humanity: 'Humanity',
};

export const MODE_DESCRIPTIONS: Record<HistoricalMode, string> = {
  civilisations: 'Approximate reach of political and cultural formations',
  trade: 'Commercial and maritime networks, and what moved along them',
  conflict: 'Expansion, rupture and the pressure of organised violence',
  ideas: 'How beliefs, knowledge and techniques travelled',
  humanity: 'Cities, migration, labour and connection',
};

/** The three instructions the interaction spec allows, and no more. */
export const ONBOARDING_STEPS = [
  'Drag the globe to explore.',
  'Drag the ring to move through time.',
  'Select a pulse to understand what changed.',
];
