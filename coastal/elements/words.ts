import type { Tint } from '../materials/theme';
import type { faces } from '../tokens/words';

/** What someone made subtitles look like. */
export type Wording = {
  /** In percent of what they are by themselves. */
  size: number;
  /** One of the fonts in tokens/words.ts. */
  face: keyof typeof faces;
  /** The colour of the words. `light` is the ink, so over something light it turns dark by itself. */
  tint: Tint;
  /** What they stand on: nothing, a shadow round the letters, a dark the picture comes through, or one of the materials. */
  on: 'none' | 'shadow' | 'dark' | 'clear' | 'glass';
};
