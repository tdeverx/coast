// What starts when someone plays a title: where they are in it, or an episode they picked, and what comes after it.
import { mine, type Yours } from '../card/yours.svelte';
import { episode as asEpisode, film, run, type Among, type Item, type Playback } from '../player/playback.svelte';
import { factsOf, wideOf, type Title } from '../search/brain/library';
import { pageOf } from './library';
import { nextOf, type Episode, type Season } from './pages';

export type Pick = { season: Season; at: number };
export const yoursOf = ({ id, facts }: Episode): Yours => ({ ...facts, ...mine.of(id) });

/** `start` is from the beginning, wherever you were. Without a pick, a series goes on where you are. */
export function toPlay(title: Title, pick?: Pick, start = false): { what: Item; among?: Among } | undefined {
  const { id, name, minutes, medium } = title, page = medium === 'watch' ? pageOf(id)?.page : undefined;
  if (medium !== 'watch' && medium !== 'listen') return;
  const seasons = page?.seasons ?? [], now = pick ?? nextOf(seasons, yoursOf) ?? (seasons[0] && { season: seasons[0], at: 0 });
  if (now) {
    const { season, at } = now, list = season.episodes.map((one, i) => asEpisode({ ...one, series: name, season: season.name, at: i, left: start && i === at ? undefined : yoursOf(one).left }));
    return { what: list[at]!, among: { title: season.name, list: list.filter((_, i) => !yoursOf(season.episodes[i]!).comes) } };
  }
  const { left } = { ...factsOf(title), ...page?.facts, ...mine.of(id) } as Yours;
  return { what: { ...(id === film.id && film), id, kind: medium === 'watch' ? 'film' : 'song', title: name, line: title.by ?? undefined, art: wideOf(title), ...run(minutes ?? 90, start ? undefined : left) } };
}
export const begin = (playback: Playback, ...what: Parameters<typeof toPlay>) => { const found = toPlay(...what); if (found) playback.start(found.what, found.among); };
