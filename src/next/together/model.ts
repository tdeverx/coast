import type { Face } from 'coastal';
import type { PlannedParty } from '#lib/planning/parties.js';
import type { Word } from '#lib/social/words.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { Known } from '../hub/friends.svelte';
import type { Shown } from '../titles';

/** Every way into the same conversation hands the sidebar a title, never a copy of the words. */
export type Topic = Pick<Shown, 'name' | 'href' | 'wide'> & { id: string };
export type Talk = { title: Topic } & (
  | { view: 'comments' | 'write' }
  | { view: 'review'; reviewId: string }
);
export const talkId = (topic: Talk) => `talk/${topic.view}/${topic.view === 'review' ? topic.reviewId : topic.title.id}`;
export const about = (one: Shown): Topic => ({
  id: one.thing?.workId ?? one.id, name: one.name, href: one.href, wide: one.wide || one.tall,
});
export type Said = { title: Shown; word: Word };
export type Round = { title: Shown; words: Word[]; waiting: number; bare?: boolean };
export type EventCard = { id: string; title: Shown; who: Face[]; rank?: number };
export type Piece =
  | { as: 'comments'; round: Round }
  | { as: 'words'; name: string; said: Said[]; on?: 'person' | 'thing'; review?: Topic; more?: () => void }
  | { as: 'events'; name: string; items: EventCard[]; wide?: boolean }
  | { as: 'watching'; people: Known[]; onProfile?: boolean }
  | { as: 'nights'; name: string; nights: PlannedParty[]; plan?: boolean }
  | { as: 'waiting'; more?: () => void; items: { title: Shown; count: number }[] }
  | { as: 'prompt'; item: ShelfItem; with?: Known }
  | { as: 'more'; again?: () => void }
  | { as: 'empty' };

export type Feed = { items: ShelfItem[]; hasMore: boolean; next: Record<string, string> | null };
export const together = (key: string, piece: Piece) => ({ key, as: 'together' as const, piece });
