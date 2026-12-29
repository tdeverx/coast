// What a shared link gives away of a title and of whoever watches along, turned into what the pages and the kit show. Nothing is asked from here, and nothing is a look.
import type { Face, Featured, SkyName } from 'coastal';
import type { SharedPerson } from '#lib/sharing/guests.server.js';
import type { sharedDetailsState, sharedPresentation } from '#lib/sharing/presentation.server.js';
import type { MediaInsights } from '#lib/media/details.js';
import { invitationItem } from '#lib/sharing/invitation-item.js';
import type { MediaView } from '#lib/ui/types.js';
import { long } from '../card/badges';
import { placeOf, type Detail } from '../title/pages';
import { time } from '../when';

export type Card = Awaited<ReturnType<typeof sharedPresentation>>;
export type Shared = Omit<Awaited<ReturnType<typeof sharedDetailsState>>, 'cast'>;
export type Cast = Awaited<ReturnType<typeof sharedDetailsState>>['cast'];

/** A link says who someone is by name alone. The same name is the same person, in the cast and among the makers. */
export function idOf(name: string) {
  let id = 0;
  for (const letter of name) id = (id * 31 + letter.codePointAt(0)!) >>> 0;
  return id;
}
/** What the page of a movie takes, with only what the link gives away. */
export function detailOf(card: Card, cast: Cast): Detail {
  const item: MediaView = { ...(invitationItem(card) as MediaView), id: card.id, available: true };
  return { item, episodes: [], members: [], parents: [], next: null, seasons: [], cast: cast.map((one) => ({ ...one, id: idOf(one.name) })) };
}
export const named = (insights: MediaInsights | null) => insights && { ...insights, crew: insights.crew.map((one) => ({ ...one, id: idOf(one.name) })) };

const kinds: Record<string, string> = { track: 'Song', book: 'Book', comic: 'Comic' };
/** by hand: enough covers for a wall that runs off every edge */
const WALL = 14;
/** What has no page of its own yet stands before a wall of its cover. For an episode that is the poster of its show, so nothing of what happens in it is given away. */
export function shownOf(card: Card, note?: string): Featured {
  const episode = card.kind === 'episode', cover = card.cover ?? card.poster;
  return {
    id: card.id, name: card.title, note, path: episode ? card.showTitle : card.by, story: card.overview ?? card.about ?? undefined,
    ...(cover ? { wall: Array.from({ length: WALL }, () => cover) } : {}),
    facts: [episode ? placeOf({ seasonNumber: card.season ?? undefined, episodeNumber: card.episode ?? undefined }, true) : kinds[card.kind], card.year ? String(card.year) : '', card.minutes ? long(card.minutes) : '', card.certificate].filter((fact): fact is string => !!fact),
  };
}
export const coverOf = (card: Card) => card.cover ?? card.poster ?? card.backdrop ?? '';
/** As the player names it. */
export const callOf = (card: Card) => (card.kind === 'episode' && card.showTitle ? `${card.showTitle}, ${card.title}` : card.title);

export type Trouble = 'closed' | 'out' | 'wrong' | 'full' | 'failed';
/** What went wrong with the link, by what the server answers. `code` tells apart what has the same status. */
export const troubleOf = (status: number | undefined, code?: string): Trouble => (code === 'removed' ? 'out' : status === 410 ? 'closed' : status === 400 || status === 401 || status === 403 || status === 404 ? 'wrong' : status === 429 ? 'full' : 'failed');
const skies: Record<Trouble, { name: string; sky: SkyName; story: string }> = {
  closed: { name: 'This link has closed', sky: 'dusk', story: 'Links only stay open for a while. Whoever sent it can make you a new one.' },
  out: { name: 'You’re not in this party', sky: 'dusk', story: 'The host took you out of it.' },
  wrong: { name: 'This page isn’t here', sky: 'fog', story: 'Part of the link may be missing. Open it again from the message it came in.' },
  full: { name: 'It’s full right now', sky: 'night', story: 'Everyone this link has room for is watching. Try again when someone leaves.' },
  failed: { name: 'No answer', sky: 'overcast', story: 'The server it is on didn’t answer. Your link is fine.' },
};
export const skyOf = (trouble: Trouble): Featured => ({ id: trouble, ...skies[trouble] });

/** by hand: from here on people call it tonight */
const EVENING = 17;
/** Tonight, Today, Tomorrow. A time is never further away than a day. */
export function whenOf(at: string, now = new Date()) {
  const then = new Date(at), today = then.toDateString() === now.toDateString();
  return { day: !today ? 'Tomorrow' : then.getHours() >= EVENING ? 'Tonight' : 'Today', at: time(then) };
}
export function untilOf(at: string, now = new Date()) { const then = new Date(at); return `${time(then)}${then.toDateString() === now.toDateString() ? '' : ' tomorrow'}`; }

/** Everyone who comes, each under a name of their own, as two people can be called the same. */
export function crowdOf(people: SharedPerson[], you: Face): (Face & { id: string; line?: string; you: boolean })[] {
  const taken = new Map<string, number>();
  return people.map((one) => {
    const said = one.you && !one.host ? you.name : one.name || 'Someone', many = (taken.get(said) ?? 0) + 1;
    taken.set(said, many);
    return {
      id: one.id, name: many > 1 ? `${said} ${many}` : said, art: one.you && !one.host ? you.art : one.picture, you: one.you,
      line: one.host ? 'Has the controls' : one.you ? (one.coming ? 'You’re in' : undefined) : one.here ? 'Is here' : 'Is coming',
    };
  });
}
