// A party before it starts: what is on, who is asked and what they said. The server hands it out like this, and the sidebar draws it.
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { PartySettings } from '#lib/playback/synced/model.js';

export type PartyAnswer = 'asked' | 'yes' | 'no';
export type Asked = { id: string; name: string; avatar: string | null; answer: PartyAnswer; /** Which of the moments they can make. */ slots: string[]; /** When they would rather have it. */ wish: string | null };
export type PlannedParty = {
  id: string;
  host: { id: string; name: string; avatar: string | null };
  /** What the host calls it. */
  name: string | null;
  /** Whose evening it is, for whoever is in that club. */
  club: { id: string; name: string } | null;
  /** One after another. */
  titles: ShelfItem[];
  /** Minutes between two of them. */
  pause: number;
  /** Nothing while everyone still chooses. */
  startsAt: string | null;
  /** The moments they choose from, the first one first. */
  slots: string[];
  asked: Asked[];
  /** What the ticket is made of: the picture of one of its titles, by its id. Nothing is the first one's. */
  look: string | null;
  /** Goes with the invite. */
  note: string | null;
  lets: PartyLets;
  /** Minutes before it that everyone is reminded. */
  remind: number;
  /** What someone would like to have on too, and who else would. What most would comes first. */
  ideas: { title: ShelfItem; likes: string[] }[];
};
/** How a party keeps together once it plays. */
export type PartyRules = { /** It starts once everyone said they are ready. */ ready: boolean; /** Everyone waits for whoever falls behind. Else they catch up alone. */ waits: boolean; /** What happens when the host drops out. */ drops: PartySettings['hostDisconnect'] };
/** What whoever comes may do, and how it goes. */
export type PartyLets = PartyRules & { /** Ask someone who is a friend of the host too. */ bring: boolean; /** Say what else could be on. */ suggest: boolean; /** Pause and skip, once it plays. */ control: boolean };
export const lets: PartyLets = { bring: false, suggest: true, control: false, ready: false, waits: true, drops: 'transfer' };
/** What a ticket can be in place of a picture. */
export const reminders = [5, 15, 30, 60, 1440] as const;
/** Who can be asked, and what there is to watch: what most of those who are picked have on their lists comes first. */
export type PartyChoices = { friends: { id: string; name: string; avatar: string | null }[]; titles: ShelfItem[]; /** By title, who has it on their list. */ wants: Record<string, string[]> };

/** Everyone in a party counts, so with the host that is one more. */
export const most = { asked: 15, titles: 8, slots: 24, pause: 120, name: 40, note: 80, ideas: 24 } as const;
/** What can be on at a party: everything people can watch, hear or read together. A game each plays by themselves. */
export const kinds = ['movie', 'show', 'episode', 'album', 'track', 'book', 'comic'] as const;
/** What has a square cover. */
export const heard = ({ kind }: { kind: string }) => kind === 'album' || kind === 'track';
/** What a title takes when Coast does not know. by hand: about as long as a movie is, an episode, a record, a song, and an evening of reading */
export const usual: Record<string, number> = { movie: 120, show: 45, episode: 45, album: 45, track: 4, book: 60, comic: 30 };
type Long = { kind: string; runtimeMinutes?: number | null; duration?: number };
export const minutesOf = ({ kind, runtimeMinutes, duration }: Long) => runtimeMinutes || (kind !== 'show' && Math.round((duration ?? 0) / 60)) || usual[kind] || usual.movie!;
/** Several of them, in words. */
export const manySays = (titles: Pick<ShelfItem, 'kind'>[]) => `${titles.length} ${titles.every(({ kind }) => kind === 'movie') ? 'movies' : 'titles'}`;
/** All of it, with the breaks. */
export const lasts = (titles: Long[], pause: number) => titles.reduce((sum, one) => sum + minutesOf(one), 0) + Math.max(0, titles.length - 1) * pause;
/** The moment most can make, and of several the first. */
export const best = ({ slots, asked }: Pick<PlannedParty, 'slots' | 'asked'>) => {
  const many = (slot: string) => asked.filter((one) => one.slots.includes(slot)).length;
  return slots.toSorted((one, other) => many(other) - many(one) || one.localeCompare(other))[0];
};
