import type { ShelfItem } from '#lib/ui/shelves/types.js';
import type { PlannedParty } from '#lib/planning/parties.js';
/** What is known already where a party is planned from. */
export type Begins = { titles?: ShelfItem[]; /** The ids of friends. */ friends?: string[]; /** Whose evening it is: then everyone in that club can be asked, friend or not. */ club?: { id: string; name: string } };
// The way to parties for later from the pages: to plan one, from a title, its menu or a friend, and to those someone goes to. The shell sets it to what the sidebar knows.
export const planning: { open: (begins?: Begins) => void; /** Your own, and those you said yes to. */ going: () => PlannedParty[]; see: (id: string) => void } = { open: () => {}, going: () => [], see: () => {} };
