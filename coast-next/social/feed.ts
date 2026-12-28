// What friends did and said. All of it made up, on real titles where the build was handed some. No looks in here.
import type { ChatLine, Face } from '../../coastal';
import { friends } from '../friends/who';
import { people as home } from '../hub/people';
import type { Title } from '../search/brain/library';
import { one } from './pool';

const TONES = { open: { label: 'Open', tone: 'info' }, online: { label: 'Online', tone: 'success' }, away: { label: 'Away', tone: 'warning' }, busy: { label: 'Busy', tone: 'danger' }, offline: undefined } as const;
export const you: Face = { name: home[0]!.name, art: home[0]!.face };
export const face = (name: string, how = false): Face => { if (name === you.name) return you; const friend = friends.find((one) => one.name === name); return { name, art: friend?.art, status: how && friend ? TONES[friend.how] : undefined }; };
export const faces = (...names: string[]) => names.map((name) => face(name));
export const near = (name: string) => (friends.find((one) => one.name === name)?.match ?? 50) / 100;

/** One thing worth telling. `says` is in their own words, `did` is what Coast knows by itself. */
export type Post = { id: string; who: string[]; title: Title; days: number; at: string; did: string; stars?: number; says?: string; signs?: [sign: string, ...who: string[]][]; replies?: [who: string, text: string][]; /** Its words give something away, and you are not there yet: they open after this. */ after?: string };
const post = (who: string, id: string, days: number, at: string, did: string, more: Partial<Post> = {}, start = 0): Post => ({ id: `${who} ${id} ${days}`, who: who.split(' '), title: one(id, start), days, at, did, ...more });
export const posts: Post[] = [
  post('Mira', 'practical-magic-2', 0, '21:40', 'Gave it 5 stars', { stars: 5, says: 'The kitchen scene. I am moving in with my aunts.', signs: [['❤️', 'Ana', 'Joss', 'Wren'], ['😂', 'Theo']], replies: [['Joss', 'You said that after the first one'], ['Mira', 'And I meant it']] }, 0),
  post('Joss Devi', 'lanterns', 0, '20:55', 'Finished episode 6 together', { says: 'Nobody told me it was going to be that kind of episode.', signs: [['😮', 'Mira']], after: 'episode 6' }, 1),
  post('Theo', 'wildwood', 0, '19:10', 'Kept it for later', {}, 2),
  post('Ana', 'zootopia', 0, '17:30', 'Watched it again', { says: 'Fourth time. The sloth still wins.', signs: [['😂', 'Mira', 'Devi']] }, 3),
  post('Oskar', 'gladiator', 0, '14:05', 'Gave it 4 stars', { stars: 4 }, 9),
  post('Wren', 'encanto', 1, '22:15', 'Loved it', { says: 'I will not be talking about it. You know what about.', signs: [['😂', 'Ana', 'Theo', 'Joss']], replies: [['Theo', 'We don’t']] }, 4),
  post('Noor', 'agatha-all-along', 1, '21:20', 'Started it', {}, 5),
  post('Devi', 'the-gilded-age', 1, '20:40', 'Finished season 2', { stars: 4.5, says: 'Everyone in it needs a nap and a smaller hat.' }, 6),
  post('Mira', 'black-mirror', 1, '18:00', 'Gave it 3 stars', { stars: 3 }, 7),
  post('Ana', 'the-lord-of-the-rings-the-fellowship-of-the-ring', 1, '13:15', 'Began all three', { says: 'Snacks are planned. See you on Monday.' }, 8),
  post('Joss', 'loki', 2, '23:05', 'Gave it 5 stars', { stars: 5, says: 'Best last ten minutes of anything this year.', signs: [['🔥', 'Devi', 'Mira']] }, 0),
  post('Theo', 'puss-in-boots', 2, '19:30', 'Loved it', {}, 9),
  post('Saskia', 'visionquest', 2, '18:20', 'Kept it for later', {}, 2),
  post('Elio', 'wonder-woman', 2, '16:00', 'Gave it 2 stars', { stars: 2, says: 'It was fine! Fine!' }, 3),
  post('Wren', 'the-simpsons', 2, '12:40', 'Is on season 9', {}, 6),
  post('Mira', 'forgotten-island', 4, '21:10', 'Gave it 4 stars', { stars: 4, says: 'Come for the island, stay for the grandmother.' }, 1),
  post('Oskar', 'cyberpunk-edgerunners', 4, '20:00', 'Finished it', { stars: 5 }, 8),
  post('Ana', 'inside-out-2', 4, '18:30', 'Watched it', {}, 5),
  post('Devi', 'casper', 4, '15:45', 'Loved it', { says: 'Older than me and still floating.' }, 4),
];
/** Their words, unless those have to wait. */
export const wordsOf = ({ says, after }: Post) => (after ? undefined : says);
const DAY = 24 * 60 * 60_000, dated = (days: number) => new Date(Date.now() - days * DAY);
export const dayOf = (days: number) => ({ place: dated(days).getDate(), month: dated(days).toLocaleDateString('en-GB', { month: 'long' }), label: days === 0 ? 'Today' : days === 1 ? 'Yesterday' : dated(days).toLocaleDateString('en-GB', { weekday: 'long' }) });
export const and = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]!);
export const when = ({ days, at }: Post) => (days ? `${dayOf(days).label}, ${at}` : at);
export const signsOf = (post: Post, mine?: string): ChatLine['signs'] => {
  const all = (post.signs ?? []).map(([sign, ...who]) => ({ sign, by: who.map((name) => face(name)) as (Face | undefined)[] }));
  if (mine) { const same = all.find(({ sign }) => sign === mine); if (same) same.by = [undefined, ...same.by]; else all.push({ sign: mine, by: [undefined] }); }
  return all.map(({ sign, by }) => ({ sign, count: by.length, by }));
};

/** What several of them are talking about. */
export const talks = [
  { title: one('lanterns', 1), who: ['Joss', 'Devi', 'Mira'], where: 'Friends are at episode 6, you at 3', lines: [['Mira', 'The two of them in the car is the whole show for me'], ['Devi', 'I would watch ten hours of just the car'], ['Joss', 'Wait until you see who is driving']] as [string, string][], hidden: 4, till: 'after episode 6' },
  { title: one('practical-magic-2', 0), who: ['Mira', 'Ana', 'Wren'], where: '4.7 stars between them', lines: [['Mira', 'The kitchen scene. I am moving in with my aunts.'], ['Ana', 'Midnight margaritas are back and so am I'], ['Wren', 'Saw it twice. In one day.']] as [string, string][], hidden: 0, till: '' },
  { title: one('loki', 2), who: ['Joss', 'Theo'], where: 'You finished it in May', lines: [['Joss', 'Best last ten minutes of anything this year'], ['Theo', 'I had to sit down. I was already sitting.']] as [string, string][], hidden: 0, till: '' },
];

/** Who is on tonight, each as a channel. In minutes since midnight. */
export const NOW = 21 * 60 + 12;
export const evening = [
  { name: 'Mira', all: [{ title: one('practical-magic', 3), at: 19 * 60 + 10, minutes: 104, line: '4 stars' }, { title: one('lanterns', 1), at: 21 * 60, minutes: 58, line: 'Episode 7, open to join' }] },
  { name: 'Joss', all: [{ title: one('gladiator', 4), at: 19 * 60 + 45, minutes: 155, line: 'With Devi, 68 min left' }] },
  { name: 'Theo', all: [{ title: one('the-simpsons', 5), at: 19 * 60 + 20, minutes: 66, line: 'Three episodes' }, { title: one('puss-in-boots', 6), at: 20 * 60 + 40, minutes: 90, line: '58 min left' }] },
  { name: 'Ana', all: [{ title: one('agatha-all-along', 7), at: 20 * 60 + 35, minutes: 45, line: 'Episode 2, 8 min left' }] },
  { name: 'Wren', all: [{ title: one('encanto', 8), at: 19 * 60, minutes: 102, line: 'Loved it' }, { title: one('dream-productions', 9), at: 21 * 60 + 5, minutes: 40, line: 'Episode 1, just began' }] },
];

// The sidebar tells the same evening as the page.
for (const friend of friends) {
  const on = evening.find(({ name }) => name === (friend.name === 'Devi' ? 'Joss' : friend.name))?.all.at(-1);
  if (on || friend.doing) friend.doing = on && { id: on.title.id, name: on.title.name, art: on.title.wide ?? '', medium: 'watch', left: on.at + on.minutes - NOW };
  friend.lately = posts.filter(({ who }) => who.includes(friend.name)).slice(0, 3).map((post) => ({ id: post.title.id, name: post.title.name, art: post.title.wide ?? post.title.tall ?? '', line: post.did }));
}
