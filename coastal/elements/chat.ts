/** Someone in a chat. Whoever has no picture shows their first letter. */
export type Who = { name: string; art?: string };

/** One thing said. */
export type ChatLine = {
  id: string;
  text: string;
  /** Who said it. Without anyone it was you. */
  from?: Who;
  /** What others felt about it, the first one first. */
  signs?: { sign: string; count: number }[];
};

/** Something to feel in one press: an emoji, and what it is called for a screen reader. */
export type Reaction = { sign: string; label: string };

/** A reaction that has just been sent to everyone, and rises once. */
export type Felt = { id: string; sign: string; from?: Who };

export const reactions: Reaction[] = [
  { sign: '❤️', label: 'Love' }, { sign: '😂', label: 'Laugh' }, { sign: '😮', label: 'Wow' },
  { sign: '😢', label: 'Sad' }, { sign: '👏', label: 'Applause' }, { sign: '🔥', label: 'Fire' },
];

/** Two lines in a row from the same person flow into one drop. */
export const sameVoice = (a?: ChatLine, b?: ChatLine) => !!a && !!b && a.from?.name === b.from?.name;
