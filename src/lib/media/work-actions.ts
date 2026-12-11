import type { GameStatus } from '#lib/games/model.js';
import type { ReadingState } from '#lib/reading/model.js';
import type { ActiveCheckin } from '#lib/social/checkins.js';

export type WorkList = { id: string; name: string; playlist: boolean; entries: { id: string; position: number }[]; count: number };
export type WorkListPage = { items: WorkList[]; page: number; pages: number; total: number };
export type GameActionState = { gameId?:string;releaseDate?:string|null; platforms: string[]; playthrough: { id: string; status: GameStatus; progressPercent: number; repeat: boolean; platform: string | null } | null };
export type ReadingActionState = { state: ReadingState; page: number; totalPages: number | null; rereadId?: string | null; hasBookmark?: boolean };
export type WorkActionState = {
  reasons: { relationship: string; origin: string }[];
  rating: number | null; queued: boolean;
  game: GameActionState | null; reading: ReadingActionState | null;
  activeCheckin?: ActiveCheckin | null;
};
