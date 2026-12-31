// What the page of a book or a comic makes of what Coast says about it. Nothing is asked from here, and nothing is a look.
import { toGo, type Featured } from 'coastal';
import { comicCoverUrl } from '#lib/reading/cover.js';
import type { ReadingDetailData } from '#lib/reading/presentation.js';
import type { Issue } from '#lib/reading/pages.js';
import type { MediaCardPresentation } from '#lib/ui/types.js';
import type { Along } from '../foot.svelte';
import { cardOf, picturesOf } from '../pictures';
import { lookIn, row } from '../title/lines';
import { topicFacts } from '../page/facts';
import { workHero } from '../titles';
import { many } from '../when';

/** What the top of the page is about: the one someone came for, or another of its series. */
export type Reads = { id: string; card: MediaCardPresentation; number?: string; year?: number; story?: string; pages?: number; by?: string[]; topics?: string[] };
export type Sort = 'book' | 'comic';
const at = (card: MediaCardPresentation) => card.trackingProgress?.value ?? 0;
export const begun = (card: MediaCardPresentation) => !card.watched && at(card) > 0;
const part = (kind: Sort, number?: string) => (number ? `${kind === 'book' ? 'book' : 'issue'} ${number}` : '');
/** by hand: as many pages as the thickest book here has, and the thinnest a book still looks like one */
const THICK = 900, THIN = 0.15;

/** The card of what the page is about, from what it says of itself. */
export function cardFrom({ item, progress }: ReadingDetailData, known?: MediaCardPresentation): MediaCardPresentation {
  return {
    ...(known ?? { id: item.id, kind: item.kind, title: item.title, href: `/media/${item.id}`, workId: item.id }), title: item.title, poster: comicCoverUrl(item.coverUrl), backdrop: item.backdropUrl, artwork: item.artwork, year: item.publishedYear, available: !!item.available,
    ...(progress ? { watched: progress.state === 'completed', trackingProgress: { unit: 'pages' as const, value: progress.page, ...(progress.totalPages ? { total: progress.totalPages } : {}) } } : {}),
  };
}
/** Its number says enough where its name is only that of the series. */
export function readingHero(kind: Sort, one: Reads, series?: { name: string; all: number; read: number }, leads = true): Featured {
  const { card, number, year, story, pages, by } = one, only = !!series && card.title.replace(/\s*#?\s*[\d.]+$/, '').trim().toLowerCase() === series.name.trim().toLowerCase(), makers = by?.length ? by.slice(0, 2).join(' and ') : undefined;
  const hero = workHero(card, { story: story || undefined, path: series ? [only ? undefined : series.name, part(kind, number)].filter(Boolean).join(', ') || undefined : makers });
  if (typeof hero.path === 'string' && hero.path) hero.path = hero.path.charAt(0).toUpperCase() + hero.path.slice(1);
  return {
    ...hero, name: only ? series!.name : card.title, cover: hero.cover && { ...hero.cover, thick: Math.min(1, Math.max(THIN, (pages ?? THICK / 3) / THICK)) },
    facts: [...[series ? makers : undefined, year ? String(year) : undefined, pages ? many(pages, 'page') : undefined, series ? `${series.read} of ${series.all} read` : undefined].filter((fact): fact is string => !!fact), ...topicFacts(one.topics?.slice(0, 2) ?? [], leads)],
    note: hero.note ?? (card.available || card.listens ? undefined : 'Not in your library'),
  };
}

/** Where someone is in a series: at the first they have not finished, some of the way into it when they began it, or at the end. */
export function reachedIn(issues: Issue[]): number {
  const to = issues.findIndex(({ card }) => !card.watched);
  if (to < 0) return issues.length;
  const { value, total } = issues[to]!.card.trackingProgress ?? {};
  return to + (value && total ? Math.min(0.99, value / total) : 0); // by hand: it is not over before it is
}
/** Under each in the order to read them: what is behind you, what comes, and what is missing. */
export function placeIn(issues: Issue[], which: number): string {
  const { card, year } = issues[which]!, next = Math.floor(reachedIn(issues));
  if (card.watched) return 'Read';
  if (begun(card)) return `Page ${at(card)}${card.trackingProgress?.total ? ` of ${card.trackingProgress.total}` : ''}`;
  if (!card.available && !card.listens) return 'Not in your library';
  if (which === next) return which ? 'Read this next' : 'Start here';
  return year ? String(year) : 'Not read yet';
}
/** How an issue is called in its row. */
export const issueName = (kind: Sort, { number, card }: Issue, series: string) => (kind === 'comic' && number ? `Issue ${number}` : card.title || series);

/** All of a series on the bar at the foot, one part for each. */
export function runLine(of: { id: string; name: string; kind: Sort; issues: Issue[]; look?: number; onlook: (at: number) => void }): Along {
  const { id, name, kind, issues, look, onlook } = of, reach = reachedIn(issues), { now, pages } = lookIn(issues.length, reach, look, onlook), one = kind === 'book' ? 'book' : 'issue';
  return {
    ...row(issues.length, now, onlook), onplay: () => {}, pages,
    playing: {
      kind: 'page', one, id, title: name, at: reach, length: issues.length, look: look === undefined ? undefined : look + 0.5, chapters: issues.map((one, at) => ({ at, title: issueName(kind, one, name) })), // by hand: in the middle of it, so the line lies on it
      what: (to) => { const at = Math.min(issues.length - 1, Math.max(0, Math.floor(to))), one = issues[at]!, rest = issues.length - at - 1, art = picturesOf(one.card, false)[0]; return { id: one.id, name: issueName(kind, one, name), line: placeIn(issues, at), art: art && cardOf(art), at: `${at + 1} of ${issues.length}`, rest: toGo(rest) }; },
    },
  };
}
