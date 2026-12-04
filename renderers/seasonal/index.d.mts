import type { SeasonalMix } from '../../src/lib/seasonal/preferences.js';

export function mountSeasonalEffects(initial: SeasonalMix): {
  update(mix: SeasonalMix): void;
  destroy(): void;
};
