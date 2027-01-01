// How far someone is in what a club is on, in a few words, and what waits for them further on.
import type { Far } from '#lib/clubs/model.js';
import type { WordPlace } from '#lib/social/words.js';
import type { ShelfItem } from '#lib/ui/shelves/types.js';
import { shownOf } from '../titles';
import { partOf } from '../together/words';
import { percent } from '../when';

/** The title as a whole, whoever's copy of it this is. */
export const workOf = (item: ShelfItem) => shownOf(item).thing?.workId ?? item.id;
/** How far someone is in something, in a few words. */
export const farOf = ({ place, part, through }: Pick<Far, 'place' | 'part' | 'through'>) => (through ? 'Finished it' : !place ? 'Not begun' : place.episode != null || place.track != null || place.unit === 'pages' ? partOf(place) : part ? `${percent(part)} in` : 'Begun');
/** What waits and where that goes on. */
export const waitsOf = (waiting: number, opens: WordPlace | null | undefined) => (waiting ? opens ? `${waiting.toLocaleString('en-GB')} more from ${partOf(opens)} on` : undefined : undefined);
