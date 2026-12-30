// The way to ask for a title, and to what became of that, from wherever it stands: a card, its menu, its page. The shell sets both to the pages in the sidebar.
import type { MediaView } from '#lib/ui/types.js';
type Part = Pick<MediaView, 'id' | 'kind' | 'showId' | 'seasonNumber'>;
export const asking: {
  open: (mediaId: string, more?: { seasons?: number[]; sharp?: boolean }) => void;
  /** To your own request for it. Without one, like when only someone else asked, to the page that asks. */
  see: (item: Part) => void;
  /** Whether there is anything left to ask for of a title that is here: other seasons, the rest of its collection, a sharper copy. */
  more: (mediaId: string) => Promise<boolean>;
} = { open: () => {}, see: () => {}, more: () => Promise.resolve(true) };
/** Asks for a title. Of a show with the season picked that it is, or that the episode is in: Seerr takes seasons, not episodes. */
export const askFor = ({ id, kind, seasonNumber }: Part) => asking.open(id, (kind === 'season' || kind === 'episode') && seasonNumber ? { seasons: [seasonNumber] } : undefined);
/** It was asked for and isn't there yet, so there is something to see. */
export const isAsked = (request?: string) => request === 'asked' || request === 'coming';
