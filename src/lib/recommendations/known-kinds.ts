import { dynamicKinds, type DynamicKind } from './model';
import type { InterestWork } from './interests.server';

/** by hand: so many titles of a kind someone rated, liked or gave up on, or so many they finished or are in the middle of, before Coast picks from all there is of it. Fewer say too little about the rest */
const TOLD = 12, DONE = 25;
/** The kinds there is enough to go by for someone. */
export function knownKinds(works: readonly Pick<InterestWork, 'kind' | 'weight' | 'positive'>[]): DynamicKind[] {
  return dynamicKinds.filter(kind => {
    const mine = works.filter(work => work.kind === kind || kind === 'album' && work.kind === 'track');
    return mine.filter(({ weight, positive }) => positive || weight < 0).length >= TOLD || mine.filter(({ weight }) => weight >= 2).length >= DONE;
  });
}
