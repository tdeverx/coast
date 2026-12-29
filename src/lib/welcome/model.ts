import type { MediaCardPresentation, MediaView } from '#lib/ui/types.js';

/** From when to when someone was away. It stays until they skipped the greeting. */
export type Away = { from: string; to: string };
/** The last seven days, today last. `title` is what most of a day went to. */
export type Week = { days: { day: string; minutes: number; title?: string }[]; titles: Record<string, MediaView | MediaCardPresentation> };
