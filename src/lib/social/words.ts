import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { emojis } from './model';

/** Only a label's coordinates travel to the browser. Recording and episode keys stay on the server. */
export type WordPlace = {
  at: number | null;
  finished: boolean;
  unit: 'seconds' | 'minutes' | 'pages';
  season: number | null;
  episode: number | null;
  track: number | null;
};
export type Speaker = { username: string; avatar: string | null; mine: boolean };
export type WordReaction = {
  emoji: typeof emojis[number];
  count: number;
  mine: boolean;
  by: Speaker[];
};
export type Word = Speaker & {
  id: string;
  workId: string;
  createdAt: string;
  parentId: string | null;
  canReply: boolean;
  place: WordPlace;
  reactions: WordReaction[];
} & (
  | { kind: 'comment'; body: string; sealed: false; stars: null }
  | { kind: 'review'; body: string | null; sealed: boolean; stars: number }
);

export type WordPage = {
  words: Word[];
  /** The only information about unreached comments is their count per title. */
  waiting: Record<string, number>;
  more: boolean;
};
export type Conversation = WordPage & { workId: string; here: WordPlace; stars: number | null };
export type WordCards = WordPage & { titles: Record<string, ShelfItem> };
export type WordInput =
  | { kind: 'comment'; workId: string; body: string; parentId?: string }
  | { kind: 'review'; workId: string; stars: number; body?: string };
