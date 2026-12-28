// A party before it starts: what is on, who is asked and what they said. The server hands it out like this, and the sidebar draws it.
import type { MediaView } from '#lib/ui/types.js';

export type PartyAnswer = 'asked' | 'yes' | 'no';
export type Asked = { id: string; name: string; avatar: string | null; answer: PartyAnswer; /** Which of the moments they can make. */ slots: string[]; /** When they would rather have it. */ wish: string | null };
export type PlannedParty = {
  id: string;
  host: { id: string; name: string; avatar: string | null };
  /** What the host calls it. */
  name: string | null;
  /** One after another. */
  titles: MediaView[];
  /** Minutes between two of them. */
  pause: number;
  /** Nothing while everyone still chooses. */
  startsAt: string | null;
  /** The moments they choose from, the first one first. */
  slots: string[];
  asked: Asked[];
  /** What the ticket is made of: the picture of one of its titles, by its id, or a color. Nothing is the first one's. */
  look: string | null;
  /** Goes with the invite. */
  note: string | null;
  lets: PartyLets;
  /** Minutes before it that everyone is reminded. */
  remind: number;
  /** What someone would like to have on too, and who else would. What most would comes first. */
  ideas: { title: MediaView; likes: string[] }[];
};
/** What whoever comes may do. */
export type PartyLets = { /** Ask someone who is a friend of the host too. */ bring: boolean; /** Say what else could be on. */ suggest: boolean; /** Pause and skip, once it plays. */ control: boolean };
export const lets: PartyLets = { bring: false, suggest: true, control: false };
/** What a ticket can be in place of a picture. */
export const tones = ['info', 'success', 'warning', 'danger'] as const;
export const reminders = [5, 15, 30, 60, 1440] as const;
/** Who can be asked, and what there is to watch: what most of those who are picked have on their lists comes first. */
export type PartyChoices = { friends: { id: string; name: string; avatar: string | null }[]; titles: MediaView[]; /** By title, who has it on their list. */ wants: Record<string, string[]> };

/** Everyone in a party counts, so with the host that is one more. */
export const most = { asked: 15, titles: 8, slots: 24, pause: 120, name: 40, note: 80, ideas: 24 } as const;
/** What a title takes when Coast does not know. by hand: about as long as a movie is */
export const usual = 120;
const minutesOf = ({ runtimeMinutes, duration }: Pick<MediaView, 'runtimeMinutes' | 'duration'>) => runtimeMinutes || Math.round(duration / 60) || usual;
export { minutesOf };
/** All of it, with the breaks. */
export const lasts = (titles: Pick<MediaView, 'runtimeMinutes' | 'duration'>[], pause: number) => titles.reduce((sum, one) => sum + minutesOf(one), 0) + Math.max(0, titles.length - 1) * pause;
/** The moment most can make, and of several the first. */
export const best = ({ slots, asked }: Pick<PlannedParty, 'slots' | 'asked'>) => {
  const many = (slot: string) => asked.filter((one) => one.slots.includes(slot)).length;
  return slots.toSorted((one, other) => many(other) - many(one) || one.localeCompare(other))[0];
};
