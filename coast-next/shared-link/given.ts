// What was shared: one movie, one episode, one comic or one song, as a link can only be for one thing. Real ones or made-up ones. Who sent it, their words and the times are always made up.
import real from 'virtual:shared';
import type { Face, Featured, IconName } from '../../coastal';
import { from } from '../for-you/media';
import clip from '../hero/clip.webm';
import { people } from '../hub/people';
import { episode, run, type Item } from '../player/playback.svelte';
import { film, heroOf, title } from '../search/brain/library';

export type Sort = 'movie' | 'episode' | 'comic' | 'song';
export const sorts: { value: Sort; label: string }[] = [{ value: 'movie', label: 'Movie' }, { value: 'episode', label: 'Episode' }, { value: 'comic', label: 'Comic' }, { value: 'song', label: 'Song' }];
export type Given = {
  id: string; sort: Sort; name: string;
  /** What it is part of, and where in that. */
  of?: string; place?: string;
  facts: string[]; story?: string; logo?: string; tint?: string;
  /** Its cover or poster, its wide picture, and only its colours. */
  tall: string; large?: string; soft: string;
  minutes?: number;
  does: { icon: IconName; label: string };
};
const plays = { icon: 'play', label: 'Play' } as const, reads = { icon: 'book', label: 'Read' } as const;
const drawn = from(0), pick = (id: string) => drawn.find((one) => one.id === id)!;
const min = (minutes?: number | null) => (minutes ? `${minutes} min` : undefined), all = (...facts: (string | number | undefined | null)[]) => facts.filter((one) => !!one).map(String);

const lead = title(real?.movie.id ?? 'night-ferry') ?? title('night-ferry')!, hero = heroOf(lead);
const movie: Given = { id: lead.id, sort: 'movie', name: lead.name, logo: lead.logo ?? undefined, tint: lead.tint ?? undefined, facts: hero.facts ?? [], story: lead.story ?? undefined, tall: lead.tall!, large: lead.large ?? lead.wide!, soft: real?.movie.soft ?? lead.wide!, minutes: lead.minutes ?? undefined, does: plays };
const ep = real?.episode ?? { name: 'Dead Air', of: 'Kestrel Station', place: 'Season 2, episode 5', year: 2025, minutes: 48, certificate: '12', story: 'Somebody has been answering the radio, and it is not the crew.', tall: pick('kestrel-station').tall, large: pick('kestrel-station').wide, soft: pick('kestrel-station').wide };
const comic = real?.comic ?? { name: 'Below the Trees', of: 'Below the Trees', place: 'Issue 1', year: 2025, pages: 32, story: undefined, tall: pick('understory').tall, soft: pick('understory').wide };
const song = real?.song ?? { name: 'Slow Harbour', by: 'June Alder', year: 2025, minutes: 4, tall: pick('emberline').tall, soft: pick('emberline').wide };
export const given: Record<Sort, Given> = {
  movie,
  episode: { id: 'shared-episode', sort: 'episode', name: ep.name, of: ep.of, place: ep.place, facts: all(ep.place, ep.year, min(ep.minutes), ep.certificate), story: ep.story, tall: ep.tall, large: ep.large ?? undefined, soft: ep.soft, minutes: ep.minutes ?? undefined, does: plays },
  comic: { id: 'shared-comic', sort: 'comic', name: comic.name, of: comic.of, place: comic.place, facts: all('Comic', comic.year, comic.pages && `${comic.pages} pages`), tall: comic.tall, soft: comic.soft, does: reads },
  song: { id: 'shared-song', sort: 'song', name: song.name, of: song.by, facts: all('Song', song.year, min(song.minutes)), tall: song.tall, soft: song.soft, minutes: song.minutes ?? undefined, does: plays },
};
/** Its cover, many times over, behind its words. For an episode that is the poster of its show, so nothing of what happens in it is given away. */
export const walled = (one: Given): Partial<Featured> => ({ art: undefined, wall: Array.from({ length: 14 }, () => one.tall) });
/** As the hero takes it. What only has a cover stands before a wall of it. */
export const shown = (one: Given, more: Partial<Featured> = {}): Featured => ({
  id: one.id, name: one.name, logo: one.logo, ...(one.large ? { art: one.large } : walled(one)), tint: one.tint, path: one.sort === 'movie' ? undefined : one.sort === 'comic' ? undefined : one.of, facts: one.facts, story: one.story, focus: '30% 50%',
  // The clip that stands in for trailers only goes with a made-up title.
  trailer: one.sort === 'movie' && !real ? { src: clip, part: film } : undefined, ...more,
});
/** As the player takes it, at its start and waiting. */
export const toPlay = (one: Given): Item | undefined => {
  if (one.sort === 'comic') return;
  if (one.sort === 'episode') { const [, season = '1', at = '1'] = /(\d+)\D+(\d+)/.exec(one.place ?? '') ?? []; return episode({ id: one.id, name: one.name, series: one.of!, season: `Season ${season}`, at: Number(at) - 1, art: one.large ?? one.soft, minutes: one.minutes }); }
  return { id: one.id, kind: one.sort === 'song' ? 'song' : 'film', title: one.name, line: one.sort === 'song' ? one.of : undefined, art: one.sort === 'song' ? one.tall : one.large ?? one.soft, ...run(one.minutes ?? 90) };
};

const face = (id: string): Face => { const one = people.find((person) => person.id === id)!; return { name: one.name, art: one.face! }; };
export const sender = face('rowan'), others = [face('rowan'), face('june')];
/** The pictures a guest can pick from, the same as everyone in Coast has. Made-up people without real ones. */
export const pictures: { name: string; of: string; art: string }[] = real?.faces ?? people.filter(({ id, face }) => face && !['rowan', 'june'].includes(id)).map(({ name, face }) => ({ name, of: 'Drawings', art: face! }));
/** What the sender thought of it, said once you have said it too. */
export const answer = { stars: 4.5, felt: '😮', words: 'Told you. I was not ready for that ending either.' };
export const words: Record<Sort, string> = {
  movie: 'You said you wanted something good for tonight. This one, with the lights off.',
  episode: 'This is the one I kept quoting at dinner. You don’t need to have seen the rest.',
  comic: 'Start here. If you like it I have about two hundred more.',
  song: 'This has been stuck in my head since Tuesday and now it’s your turn.',
};
/** Until when, on the clock of whoever opened it. */
export const until = (minutes: number) => { const at = new Date(Date.now() + minutes * 60_000), late = at.getDate() !== new Date().getDate(); return `${at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}${late ? ' tomorrow' : ''}`; };
