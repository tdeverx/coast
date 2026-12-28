// Which episodes of a show stand in its own row on For You. No looks in here.
import type { MediaView } from '#lib/ui/types.js';

/** The season someone goes on with, or the first one, and where in it they are. Specials only when there is nothing else. */
export function seasonOf(episodes: MediaView[]): { season: number; list: MediaView[]; at: number } | undefined {
  const usual = episodes.filter(({ seasonNumber }) => (seasonNumber ?? 0) > 0), all = usual.length ? usual : episodes;
  if (!all.length) return;
  const next = all[all.findLastIndex(({ watched }) => watched) + 1] ?? all[0]!, season = next.seasonNumber ?? 0;
  const list = all.filter(({ seasonNumber }) => (seasonNumber ?? 0) === season);
  return { season, list, at: Math.max(0, list.indexOf(next)) };
}
