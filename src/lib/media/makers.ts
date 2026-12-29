import type { Cover } from '#lib/recommendations/your-rows.js';
import type { MediaView } from '#lib/ui/types.js';

/** Networks make shows, studios make movies. */
export type MakerKind = 'networks' | 'studios';
/** What is known of one apart from its titles. */
export type MakerFacts = { /** Where it is. */ from?: string; story?: string; logo?: string; links: { label: string; href: string }[] };
/** The top of its page and the rows that do not go on. `here`: how many you can play. `total`: how many there are, when somebody knows. */
export type MakerAnswer = MakerFacts & { name: string; kind: MakerKind; here: number; total?: number; wall: Cover[]; newest: MediaView[]; best: MediaView[]; decades: { from: number; items: MediaView[] }[] };
/** Everything, what you can play, or what you can not. */
export const makerParts = ['all', 'here', 'away'] as const;
export type MakerPart = (typeof makerParts)[number];
/** `page` is the last one that was read. It can be further than the one asked for, where a page had nothing to show. */
export type MakerTitles = { items: MediaView[]; page: number; pages: number; total: number };
/** What of one can be played. The library's own list has the rest of each. */
export type MakerShelf = { ids: string[] };
export const makerHref = (kind: MakerKind, name: string) => `/${kind}/${encodeURIComponent(name)}`;
