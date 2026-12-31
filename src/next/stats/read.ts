// The stats of a book and of a comic, in the order they take turns.
import type { RunAnswer } from '#lib/reading/pages.js';
import type { Stats } from '#lib/stats/model.js';
import type { MediaCardPresentation } from '#lib/ui/types.js';
import { picturesOf } from '../pictures';
import { issueName, reachedIn, type Sort } from '../reading/words';
import { many } from '../when';
import { block, card as lent, marks, panels, prints, share, shelf, some, years, type Volume } from './pictures';
import type { Crowd } from './says';

type Reading = { id: string; kind: Sort; card: MediaCardPresentation; /** How many it has. */ pages?: number };
export function ofReading({ id, kind, card, pages }: Reading, run: RunAnswer['run'], stats: Stats, crowd: Crowd) {
  const art = picturesOf(card, false)[0], own = card.trackingProgress, inPages = own?.unit === 'percent' ? undefined : own, at = card.watched ? 0 : inPages?.value ?? 0, of = inPages?.total ?? pages ?? 0;
  const farOf = ({ watched, trackingProgress: far }: MediaCardPresentation) => (watched ? 1 : far?.value ? Math.min(0.99, far.value / (far.unit === 'percent' ? 100 : far.total || Infinity)) : 0); // by hand: it is not over before it is
  const all: Volume[] = run ? run.issues.map((one) => ({ id: one.id, name: issueName(kind, one, run.name), art: picturesOf(one.card, false)[0], seen: !!one.card.watched, far: farOf(one.card), pages: one.pages ?? one.card.trackingProgress?.total ?? undefined })) : [{ id, name: card.title, art, seen: !!card.watched, far: farOf(card), pages: of || undefined }];
  const reach = run ? reachedIn(run.issues) : farOf(card), here = run?.issues[Math.floor(reach)]?.card ?? card, page = here.trackingProgress?.unit !== 'percent' && here.trackingProgress?.total && here.trackingProgress.value ? { at: here.trackingProgress.value, of: here.trackingProgress.total } : undefined;
  const lines = lent(stats.times, crowd, art), much = share(stats.share, { one: 'page', says: (n) => many(n, 'page'), this: run ? `All of ${run.name}` : 'This one', all: `you read in ${kind}s` }, art);
  return some(kind === 'book' ? [block(at, of, art), run && shelf(all, reach, stats.on, crowd), lines, much] : [panels(all, stats.spent), prints(all, reach, page), marks(all, reach, stats.on, crowd), lines, years(stats.years, all.flatMap((one) => (one.seen && one.art) || []).slice(-8), 'issue')]);
}
