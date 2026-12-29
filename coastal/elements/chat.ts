/** Someone in a chat. Whoever has no picture shows their first letter. */
export type Who = { name: string; art?: string };

/** One thing said. */
export type ChatLine = {
  id: string;
  text: string;
  /** Who said it. Without anyone it was you. */
  from?: Who;
  /** They are still writing it, so there are no words yet. The same `id` comes back with the words, and the same drop takes them. */
  writing?: boolean;
  /** It can be taken away for good, by whoever may do that. See `onremove` of `Chat`. */
  removes?: boolean;
  /** What others felt about it, the first one first. `by` is who, in the order they came, and `undefined` in it is you. */
  signs?: { sign: string; count: number; by?: (Who | undefined)[] }[];
};

/** Something to feel in one press: an emoji, and what it is called for a screen reader. */
export type Reaction = { sign: string; label: string };

/** A reaction that has just been sent to everyone, and rises once. Without anyone it was you. */
export type Felt = { id: string; sign: string; from?: Who };

export const reactions: Reaction[] = [
  { sign: '❤️', label: 'Love' }, { sign: '😂', label: 'Laugh' }, { sign: '😮', label: 'Wow' },
  { sign: '😢', label: 'Sad' }, { sign: '👏', label: 'Applause' }, { sign: '🔥', label: 'Fire' },
];

/** Whether this key sends what is written. With shift it is a new line, and while a word is still being put together it belongs to that. */
export const sent = (event: KeyboardEvent) => event.key === 'Enter' && !event.shiftKey && !event.isComposing;
