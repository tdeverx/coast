// What friends said, all made up, about whatever titles the build was handed. No looks in here.
import real from 'virtual:library';
import type { ChatLine, Face } from '../../coastal';
import * as pool from '../row-styles/pool';
import type { Title } from '../search/brain/library';
import type { Source } from './outside';

const who = (name: string): Face => pool.faces.find((face) => face.name === name)!;
/** Someone's stars, and their words. Without words they gave only stars, and `sealed` ones wait until you have finished it. */
export type Review = { id: string; title: Title; from: Face; stars: number; words?: string; sealed?: boolean; on?: Source; yes?: boolean; all?: number };
/** Something said at a minute of an episode. */
export type Comment = { id: string; from: Face; text: string; at: number; signs?: ChatLine['signs']; on?: Source };
export type Episode = { n: number; name: string; art: string; comments: Comment[] };

export const still = (title: Title) => title.large ?? pool.wideOf(title);
const film = (i: number) => pool.movies[i % pool.movies.length]!;
export const reviews: Review[] = [
  { id: 'r1', title: film(0), from: who('Mira'), stars: 4.5, words: 'Went in for the jokes, left thinking about it for a week. The last half hour is perfect.' },
  { id: 'r2', title: film(1), from: who('Joss'), stars: 5, words: 'Loud, sad and far too short. I needed a minute in the car after.' },
  { id: 'r3', title: film(2), from: who('Ana'), stars: 3, words: 'Fun, but it keeps explaining itself. Great with popcorn, gone by Monday.' },
  { id: 'r4', title: film(3), from: who('Theo'), stars: 4, sealed: true },
  { id: 'r5', title: film(4), from: who('Devi'), stars: 5, words: 'Third time. Still cried at the same second.' },
  { id: 'r6', title: film(5), from: who('Wren'), stars: 2.5, words: 'Beautiful to look at. I could not tell you what happened in it.' },
];
/** Everyone who rated the same one. */
export const shared: Review[] = [
  { ...reviews[1]!, id: 's1', from: who('Wren'), stars: 2, words: 'Everybody talks at once. I counted.' },
  { ...reviews[1]!, id: 's2', from: who('Ana'), stars: 3.5, words: 'Good, but I would have cut the middle.' },
  { ...reviews[1]!, id: 's3', from: who('Mira'), stars: 4.5, words: 'I held my breath for the whole last scene and only noticed after.' },
  { ...reviews[1]!, id: 's4' },
  { ...reviews[1]!, id: 's5', from: who('Devi'), stars: 4 },
];
export const show = pool.shows.at(-1)!;
const own = (real as { pages?: { rows?: { show?: { seasons: { episodes: { name: string; art: string }[] }[] } } } } | null)?.pages?.rows?.show?.seasons[0]?.episodes;
const parts = own ?? pool.wides(0, 6).map((title) => ({ name: title.name, art: pool.wideOf(title) }));
const said: Omit<Comment, 'id'>[][] = [
  [{ from: who('Mira'), at: 6, text: 'I already trust nobody in this building.' }, { from: who('Joss'), at: 19, text: 'The lift scene. That is the whole comment.', signs: [{ sign: '😂', count: 2, by: [who('Mira'), who('Devi')] }] }, { from: who('Devi'), at: 41, text: 'He watched his own life back and I am not okay.', signs: [{ sign: '😢', count: 1, by: [who('Ana')] }] }],
  [{ from: who('Joss'), at: 12, text: 'Two people being clever at a table. More of this.' }, { from: who('Ana'), at: 47, text: 'Oh. OH.', signs: [{ sign: '😮', count: 3, by: [who('Mira'), who('Joss'), who('Devi')] }] }],
  [{ from: who('Mira'), at: 9, text: 'That sky is doing more acting than most people.' }, { from: who('Devi'), at: 33, text: 'I paused it to text all of you and then just sat there.', signs: [{ sign: '❤️', count: 2, by: [who('Mira'), who('Theo')] }] }],
  [{ from: who('Theo'), at: 22, text: 'Wait, go back. Did you see who was at the back?' }],
];
export const episodes: Episode[] = parts.slice(0, said.length).map(({ name, art }, i) => ({ n: i + 1, name, art, comments: said[i]!.map((one, n) => ({ ...one, id: `c${i}-${n}` })) }));
export const MINUTES = 52;
export const line = ({ id, text, from, signs }: Comment): ChatLine => ({ id, text, from: { name: from.name, art: from.art }, signs });
export const wait = 'The words wait until you finish it';
/** What they gave it, in words. */
export const gave = (one: Review) => (one.yes === undefined ? starsOf(one.stars) : one.yes ? 'Recommended' : 'Not recommended');
export const starsOf = (stars: number) => `${stars} ${stars === 1 ? 'star' : 'stars'}`;
