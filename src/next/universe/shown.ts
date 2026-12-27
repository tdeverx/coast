import type { Featured } from 'coastal';
import type { UniverseTitle } from '#lib/universes/model.js';
import { factsOf, heroOf, shownOf, type Shown } from '../titles';
import { seasonName } from '../title/pages';

/** What it is called: a season by its show, with the season said beside it. */
export const nameOf = ({ item, season, name }: UniverseTitle) => (season !== null && item ? item.showTitle ?? item.title : item?.title ?? name);
/** As its card shows it. A season Coast has no page for stands there as its show. */
export function cardOf(title: UniverseTitle): Shown | undefined {
  const { item, season, have, seen, out } = title;
  if (!item) return undefined;
  const shown = shownOf(item), comes = out ? new Date(`${out}T12:00`) : undefined;
  return { ...shown, name: nameOf(title), line: season === null ? shown.line : [seasonName(season), out?.slice(0, 4)].filter(Boolean).join(', '), away: !have, facts: { ...factsOf(item), watched: seen, comes: comes && comes > new Date() ? comes : undefined, ...(season !== null && item.kind !== 'season' && { behind: undefined }) } };
}
/** As the one you are at, large. */
export function featuredOf(title: UniverseTitle, more: Pick<Featured, 'path' | 'note'>): Featured {
  const { item, key, season } = title;
  if (!item) return { id: key, name: title.name, sky: 'dusk', ...more };
  const hero = heroOf(item);
  return { ...hero, id: key, name: nameOf(title), facts: season === null ? hero.facts : [seasonName(season), ...(hero.facts ?? []).filter(Boolean)], ...more };
}
