// A club as the server hands it out: who is in it, what it is on, what was said and where, what could come next, and what it finished.
import type { Word, WordPlace, WordReaction, Speaker } from '#lib/social/words.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';

/** Everyone fits in one party. Most of the rest is what still reads at a glance. */
export const most = { name: 40, people: 16, tracks: 8, ideas: 40, why: 140, clubs: 30, done: 12 } as const;
/** What a club can go through together. */
export const kinds = ['movie', 'show', 'book', 'comic', 'game', 'album', 'track'] as const;

export type Member = Speaker & {
  id: string;
  /** Looks after it. */
  owner: boolean;
};
/** How far someone is in something the club is on. Only of who shares that. */
export type Far = { id: string; place: WordPlace | null; /** From nothing to all of it, where that can be told. */ part: number | null; through: boolean };

/** Something it is on. */
export type Track = {
  id: string;
  title: ShelfItem;
  /** Who picked it. They may have left since. */
  by: string | null;
  startedAt: string;
  /** The last that was said where you are, and how much waits further on. */
  words: Word[];
  waiting: number;
  /** The first episode where that goes on. */
  opens: WordPlace | null;
  here: WordPlace;
  /** You are through it. */
  through: boolean;
};
/** Something it is on, with how far everyone is and what was said on the way there. */
export type Round = Track & {
  far: Far[];
  /** The places behind you where someone said something, the last one first. */
  behind: { place: WordPlace; item: ShelfItem | null; last: Word; count: number }[];
};
/** Something it finished. */
export type Done = Omit<Track, 'opens' | 'here'> & {
  finishedAt: string;
  /** What everyone gave it, of who shares that. Words wait until you have finished it too. */
  gave: (Speaker & { id: string; stars: number | null; words: string | null; sealed: boolean })[];
};
export type Idea = { id: string; title: ShelfItem; by: Speaker; why: string | null; votes: (Speaker & { id: string })[]; voted: boolean };

/** Someone to ask in who is a friend, or a friend of one. */
export type Near = { id: string; username: string; avatar: string | null };

/** On its card in Friends. */
export type ClubTile = {
  id: string; name: string;
  members: Member[];
  /** Everyone may do what its owner does. */
  shared: boolean;
  /** What you may do here. */
  runs: boolean; owns: boolean;
  /** The others see how far you are. */
  shares: boolean;
  /** Messages in the group chat you have not seen. */
  fresh: number;
  /** What it is on, by name. */
  now: { id: string; track: string; title: ShelfItem }[];
  /** What it has to do with, for the wall behind it. */
  wall: ShelfItem[];
};
/** Someone asks you in. That is all there is to see of it until you are. */
export type ClubAsk = { id: string; name: string; by: Speaker | null; people: number };
export type Clubs = { clubs: ClubTile[]; asks: ClubAsk[] };
export type ClubPage = ClubTile & {
  asked: (Speaker & { id: string })[];
  rounds: Round[];
  ideas: Idea[];
  /** The newest first. */
  done: Done[];
  /** There are more of those, further back. */
  earlier: boolean;
};

export type Message = Speaker & { id: string; body: string; createdAt: string; reactions: WordReaction[] };
export type Chat = { /** The oldest first. */ messages: Message[]; /** Some were said before these. */ more: boolean };
export type Said = { words: Word[]; waiting: number; here: WordPlace; more: boolean; track: string; workId: string };

export type ClubCommand =
  | { action: 'answer'; join: boolean }
  | { action: 'rename'; name: string }
  | { action: 'share'; on: boolean }
  | { action: 'show'; on: boolean }
  | { action: 'ask'; friends: string[] }
  | { action: 'remove'; person: string }
  | { action: 'hand'; person: string }
  | { action: 'leave' } | { action: 'end' }
  | { action: 'begin'; workId: string }
  | { action: 'finish'; track: string }
  | { action: 'drop'; track: string }
  | { action: 'suggest'; workId: string; why?: string | null }
  | { action: 'withdraw'; idea: string }
  | { action: 'vote'; idea: string; on: boolean }
  | { action: 'read' };
/** What a new one begins with. */
export type NewClub = { name: string; friends: string[]; titles: string[] };
export const reactionsTo = ['word', 'message'] as const;
