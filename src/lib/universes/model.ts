import type { MediaView } from '#lib/ui/types.js';

/** A part of a universe with a story of its own, like the X-Men movies. */
export type Strand = { id: string; name: string; level: 'main' | 'semicanon' | 'alternate' | 'non-canon'; hidden: boolean };
/** A title in a universe, or one season of a show. `key` is the title's id at Watch Order, with `#2` for the second season. */
export type Entry = { key: string; titleId: string; season: number | null; name: string; kind: string; out: string | null; weight: 'essential' | 'recommended' | 'optional' | 'skippable'; strand: string };
/** `part`: the phase, era or saga it stands in. */
export type Order = { id: string; type: string; name: string; description: string; steps: { key: string; part?: string }[] };
/** A way through for one character or one theme, or what to watch before `target` comes out. */
export type Route = { id: string; kind: string; name: string; description: string; keys: string[]; target?: string };

export type UniverseTitle = Entry & {
  /** How long it takes, all episodes together. */
  minutes: number;
  /** As Coast knows it. A season Coast has no page for is its show. Without one Coast knows only its name. */
  item: MediaView | null;
  have: boolean; seen: boolean;
  seenAt: string | null;
};
export type UniverseAnswer = { id: string; name: string; description: string; url: string | null; logo: string | null; strands: Strand[]; orders: Order[]; routes: Route[]; titles: UniverseTitle[] };
/** A universe in a list. `ids` are a few titles you have, in the universe's own order. */
export type UniverseBrief = { id: string; name: string; titles: number; have: number; seen: number; ids: string[]; picture?: string };
