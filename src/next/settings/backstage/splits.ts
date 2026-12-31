// What Backstage says of a season that TMDB keeps as a show of its own. Nothing is asked from here, and nothing is a look.
import type { LooseSeason, SplitShow } from '#lib/server/split-shows.server.js';
import { many } from '../../when';

type Shown = SplitShow['shown'];
export const shownAs = (root: string): { value: Shown; label: string; line: string }[] => [
  { value: 'both', label: 'Both', line: `In ${root} and on its own` },
  { value: 'all', label: 'Both, with every season', line: 'Each page has all of them' },
  { value: 'together', label: 'Only together', line: `Its own page leads to ${root}` },
  { value: 'own', label: 'Only on its own', line: `${root} goes on without it` },
];
export const wordOf = (shown: Shown) => ({ both: 'Both', all: 'Both, in full', together: 'Together', own: 'On its own' })[shown];
/** Which season it is, and which of its own where that isn't the first. */
export const placeOf = ({ root, part }: Pick<SplitShow, 'root' | 'part'>) => `Season ${root.season}${part.season > 1 ? `, from its season ${part.season}` : ''}`;
const why: Record<string, string> = { 'episode-ids': 'The IDs of your episodes belong to it', series: 'Both have the same series ID', dates: 'Its episodes came out on the same days', admin: 'An admin linked them' };
export const whyOf = ({ reason, taken }: Pick<SplitShow, 'reason' | 'taken'>) => (taken ? 'TMDB has this season itself now, so that one is shown' : why[reason]);
export const looseLine = ({ season, episodes }: LooseSeason) => `Season ${season}, ${many(episodes, 'episode')}`;
/** By the show they are a season of, in order. */
export const byRoot = (links: SplitShow[]) => [...Map.groupBy(links, ({ root }) => root.id).values()].map((all) => ({ id: all[0]!.root.id, title: all[0]!.root.title, all: all.toSorted((one, other) => one.root.season - other.root.season) }));
