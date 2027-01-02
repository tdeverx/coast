// What the ideas are drawn with: real titles, brought in from outside the repo, and what someone did with them, which is made up. No looks in here.
import real from 'virtual:post-play';
import type { Featured } from '../../../coastal';
import { friends as all } from '../../friends/who';
import { people } from '../../hub/people';

export type Title = { id: string; name: string; kind: 'movie' | 'show'; year: number; genres: string[]; story: string; certificate?: string; tint?: string; minutes?: number; tall: string; wide: string; large?: string; logo?: string };
export type Episode = { name: string; season: number; number: number; art: string; out: string };
export type Face = { name: string; as?: string; art?: string };
type Real = { big: Title[]; rest: Title[]; episodes: Episode[]; faces: Face[]; crew: Face[]; scenes: { name: string; at: number; art: string }[] };
export const { big, rest, episodes, faces, crew, scenes } = real as Real;
export const titles = [...big, ...rest];
export const by = (id: string) => titles.find((one) => one.id === id)!;
export const you: Face = { name: 'You', art: people[0]!.face };

/** What was watched, what comes after it and why that. An episode with the next one, or a movie with the next in its collection. */
export type Moment = {
  kind: 'episode' | 'movie';
  /** The show or the movie. */
  title: Title;
  /** What was watched, as it is called alone: the name of the episode or of the movie. */
  name: string; line: string; still: string; minutes: number;
  next: { title: Title; name: string; line: string; why: string; minutes: number; art: string; facts: string[]; story: string };
  faces: Face[];
};
const loki = by('loki'), ultron = by('avengers-age-of-ultron'), war = by('avengers-infinity-war');
/** Three of the season are seen, the third just now. */
export const SEEN = 3;
const third = episodes[SEEN - 1]!, fourth = episodes[SEEN]!;
export const moments: Record<Moment['kind'], Moment> = {
  episode: { kind: 'episode', title: loki, name: third.name, line: 'Season 1, episode 3', still: third.art, minutes: 42, faces,
    next: { title: loki, name: fourth.name, line: 'Season 1, episode 4', why: 'Next episode', minutes: 49, art: loki.large!, facts: ['Season 1', 'Episode 4', '49 min'], story: 'Two of them are left where nobody should be found, and someone back home starts asking what the files leave out.' } },
  movie: { kind: 'movie', title: ultron, name: ultron.name, line: 'Movie', still: scenes[9]!.art, minutes: 141, faces: crew,
    next: { title: war, name: war.name, line: 'Movie', why: 'Next in The Avengers', minutes: 149, art: war.large!, facts: ['Movie', String(war.year), '2h 29m'], story: war.story } },
};
/** What a `Hero` says of what comes next. */
export const lead = ({ next }: Moment, note?: string): Featured => ({ id: `${next.title.id}-${next.name}`, name: next.title.name, logo: next.title.logo, art: next.art, tint: next.title.tint, path: next.why, part: next.title.kind === 'show' ? next.name : undefined, facts: next.facts, story: next.story, note });

/** What Coast would pick, how well it fits and why it is there. */
export type Pick = Title & { match: number; why: string };
const whys = ['Because you gave Loki 4½ stars', 'Mira and Ana both gave it 5 stars', 'Sci-fi you have not started', 'New this week', 'From your Later list', 'You liked Stardust', 'Three friends are watching it', 'Short enough for tonight', 'Top of your taste this month', 'The same director as Stardust', 'Back after two years away'];
/** The Avengers in order, of which two are seen. */
export const saga = ['the-avengers', 'avengers-age-of-ultron', 'avengers-infinity-war', 'avengers-endgame', 'avengers-doomsday'].map(by);
export const picks: Pick[] = big.filter(({ id }) => id !== loki.id && id !== 'lanterns' && !saga.some((one) => one.id === id)).map((one, i) => ({ ...one, match: 96 - i * 3 - (i % 2), why: whys[i % whys.length]! }));
/** Posters Coast would pick, many of them. */
export const shelf: Pick[] = rest.map((one, i) => ({ ...one, match: 94 - ((i * 7) % 41), why: whys[(i + 3) % whys.length]! }));
/** What someone is in the middle of. */
export type Going = Title & { line: string; done: number; left: number };
const going = (id: string, line: string, done: number, left: number): Going => ({ ...by(id), line, done, left });
export const progress: Going[] = [going('lanterns', 'S1 E4, 31 min left', 0.42, 31), going('dexter-resurrection', 'S1 E7, 12 min left', 0.79, 12), going('gladiator', '38 min left', 0.58, 38), going('a-knight-of-the-seven-kingdoms', 'S1 E2, next', 0, 41), going('black-mirror', 'S3 E1, 24 min left', 0.2, 24), going('the-mummy-returns', '1h 2m left', 0.5, 62)];
/** Your stars for what you saw of the season, and the ones before it of the collection. */
export const given = [4, 3.5];
export type Friend = Face & { stars: number; said: string; ahead?: string };
const said: [number, string, string?][] = [[5, 'The train. I did not breathe.'], [4, 'Slow start, then that one long shot.', 'Two episodes ahead'], [4.5, 'Best one so far, and I will fight about it.'], [3, 'Pretty, but nothing happens?'], [5, 'Watch the next one tonight. Trust me.', 'Finished the season']];
export const friends: Friend[] = all.slice(0, said.length).map(({ name, art }, i) => ({ name, art, stars: said[i]![0], said: said[i]![1], ahead: said[i]![2] }));
export const clock = (minutes: number) => (minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes} min`);
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
