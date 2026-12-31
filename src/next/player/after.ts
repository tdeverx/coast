// What there is to watch when nothing comes after a movie or a last episode: the next one in its collection you have not seen, else something like it that is here to play, else something picked for you. Nothing is asked from here, and nothing is a look.
import type { Featured } from 'coastal';
import type { MediaView } from '#lib/ui/types.js';
import { setsOf } from '../title/scenes';
import type { Detail } from '../title/pages';
import { heroOf, nameOf } from '../titles';

export type After = {
  /** What was watched: the movie, or for an episode its show. */
  seen: MediaView;
  /** What to watch after it, and why that. Without it there is nothing to suggest. */
  to?: MediaView; why?: string;
  /** What starts then: the movie, or the episode someone is at. */
  play?: MediaView;
};

export const ready = (one: MediaView) => one.available && !one.playbackPending && !one.watched && !one.dropped;
/** The next one in the smallest collection it is in that can be watched and was not yet. */
export function followsIn({ item, collections }: Pick<Detail, 'item' | 'collections'>) {
  for (const set of setsOf(item.id, collections)) {
    const to = set.items.slice(set.items.findIndex(({ id }) => id === item.id) + 1).find(ready);
    if (to) return { to, why: `Next in ${nameOf({ kind: 'collection', title: set.title })}` };
  }
  return undefined;
}

/** What the whole screen says then. `missing`: the next episode, when that is not here to play. */
export function finishOf({ seen, to, why }: After, missing?: MediaView): Featured {
  const note = missing && `${missing.title} is next, but it isn’t here to play`;
  return to ? { ...heroOf(to, { note }), path: why } : { ...heroOf(seen, { note }), path: missing ? undefined : 'You finished' };
}
