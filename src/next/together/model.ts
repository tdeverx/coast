import type { By, Face } from 'coastal';
import type { ClubAsk, ClubTile } from '#lib/clubs/model.js';
import type { PlannedParty } from '#lib/planning/parties.js';
import type { Word } from '#lib/social/words.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { One } from '../for-you/cards';
import type { Known } from '../hub/friends.svelte';
import type { Keeps } from '../profile/kept';
import type { Outside, Score } from '../title/outside';
import type { Shown } from '../titles';

/** Every way into the same conversation hands the sidebar a title, never a copy of the words. */
export type Topic = Pick<Shown, 'name' | 'href' | 'wide'> & { id: string };
export type Talk = { title: Topic } & (
  | { view: 'comments' | 'write' }
  | { view: 'review'; reviewId: string }
  /** Someone outside Coast said it, so it is only read. */
  | { view: 'outside'; said: Outside }
  /** In a club: about one of the things it is on, by place, or the group chat, which is about nothing in particular. */
  | { view: 'club'; club: InClub; track: string }
  | { view: 'chat'; club: InClub }
);
export type InClub = { id: string; name: string };
export const talkId = (topic: Talk) => `talk/${topic.view}/${topic.view === 'review' ? topic.reviewId : topic.view === 'outside' ? topic.said.id : topic.view === 'club' ? topic.track : topic.title.id}`;
export const about = (one: Shown): Topic => ({
  id: one.thing?.workId ?? one.id, name: one.name, href: one.href, wide: one.wide || one.tall,
});
export type Said = { title: Shown; word: Word };
export type Round = { title: Shown; words: Word[]; waiting: number };
/** The same card where a club talks about it: what waits in words of its own, and a press opens what was said there. */
export type RoundIn = { waits?: string; read: () => void };
export type EventCard = { id: string; title: Shown; /** Whose doing it is, in words under the title. */ by?: By; /** Several of them, on the card itself. */ who?: Face[]; rank?: number; /** The first of a day has that day before it. */ day?: { place: number; label: string } };
/** Coast asks something of you, between the rows: a title, why it is there, and the one thing to do about it. */
export type Ask = {
  item: ShelfItem; note: string; story?: string;
  does: 'review' | 'comment' | 'plan' | 'react';
  /** Who a night would be with. */
  with?: Known[];
  /** A night with them, but not with this title again. */
  another?: boolean;
  /** What a reaction goes to, and the one you gave. */
  event?: { id: string; felt?: string | null };
};
export type Piece =
  /** On the title's own page, which has its artwork: only words. `own`: someone may write there too. */
  | { as: 'quotes'; of: 'reviews' | 'comments'; title: Shown; own: boolean; words: Word[]; waiting?: number; scores?: Score[]; outside?: Outside[] }
  | { as: 'comments'; round: Round }
  | { as: 'words'; name: string; said: Said[]; on?: 'person'; more?: () => void }
  /** Yours, the ones you are asked into, or the way to a first one. */
  | { as: 'clubs'; clubs: ClubTile[]; asks: ClubAsk[] }
  | { as: 'events'; name: string; /** Where all of them are. */ href?: string; items: EventCard[] }
  | { as: 'watching'; people: Known[]; onProfile?: boolean }
  | { as: 'nights'; name: string; nights: PlannedParty[]; plan?: boolean; /** Whose evenings they are, so another one is for everyone in it. */ club?: ClubTile }
  | { as: 'been'; name: string; nights: One[] }
  | { as: 'keeps'; name: string; keeps: Keeps[] }
  | { as: 'waiting'; more?: () => void; items: { title: Shown; count: number }[] }
  | { as: 'prompt'; ask: Ask }
  | { as: 'more'; again?: () => void }
  | { as: 'empty' }
  /** What someone set leaves nothing. */
  | { as: 'none'; clear: () => void };

export type Feed = { items: ShelfItem[]; /** The show of every episode in it. */ shows?: Record<string, ShelfItem>; hasMore: boolean; next: Record<string, string> | null };
export const together = (key: string, piece: Piece) => ({ key, as: 'together' as const, piece });
