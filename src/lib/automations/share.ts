// How bandwidth is shared: everyone gets the least first, and what is left goes round until nobody can use more.
import { blockOf } from './blocks';
import type { Step } from './steps';
export type Watching = { id: string; /** What the file itself needs, in Mbps. */ wants: number; standing?: string };
export type Sharing = { cap: number; most: number; least: number; split: string; full: string };
const weights: Record<string, number> = { good: 1, reduced: 0.5, low: 0.25 };

/** What each gets in Mbps, in the order they started. 0 means they wait for someone to stop. */
export function share(watching: Watching[], { cap, most, least, split, full }: Sharing): Map<string, number> {
  const top = ({ wants }: Watching) => Math.min(wants, Math.max(most, least)), floor = (one: Watching) => Math.min(top(one), least);
  const gets = new Map(watching.map(({ id }) => [id, 0]));
  let left = cap;
  const needs = watching.reduce((all, one) => all + floor(one), 0), lower = needs > cap && full === 'lower-everyone' ? cap / needs : 1;
  const inside: Watching[] = [];
  for (const one of watching) {
    const first = floor(one) * lower;
    // Nobody who comes later goes before someone who waits.
    if (first > left + 1e-9) break;
    gets.set(one.id, first); left -= first; inside.push(one);
  }
  for (let open = inside.filter((one) => gets.get(one.id)! < top(one)); left > 1e-6 && open.length && lower === 1; open = open.filter((one) => gets.get(one.id)! < top(one) - 1e-9)) {
    const weight = (one: Watching) => (split === 'by-standing' ? weights[one.standing ?? 'good'] : 1), all = open.reduce((sum, one) => sum + weight(one), 0), round = left;
    for (const one of open) {
      const more = Math.min(top(one) - gets.get(one.id)!, (round * weight(one)) / all);
      gets.set(one.id, gets.get(one.id)! + more); left -= more;
    }
  }
  return gets;
}

/** The checks that only look, so that what comes after one can be said right away. */
export const looks: ReadonlySet<string> = new Set(['hours', 'streams', 'title', 'standing']);
/** The steps that share the bandwidth: right after someone starts or stops, or after nothing but checks that only look. */
export function sharers(steps: Step[]): Step[] {
  const after = (list: Step[]): Step[] => {
    for (const step of list) {
      if (step.block === 'share') return [step];
      if (looks.has(step.block)) return (step.ways ?? []).flatMap((way) => after(way.steps));
      if (blockOf(step.block).as !== 'Then') return [];
    }
    return [];
  };
  return steps[0]?.block === 'audience' ? after(steps.slice(1)) : [];
}

/** What a stream can play at (`wants`), its part (`gets`) and the most it plays at now (`has`), all in bits a second. */
export type Stream = { wants: number | null; gets: number | null; has: number | null };
/** Whether it is worth changing a stream for its part: less soon, more only when it shows. */
export function fits({ wants, gets, has }: Stream): boolean {
  if (!wants) return true;
  const now = Math.min(wants, has ?? wants), then = Math.min(wants, gets ?? wants);
  return then >= now * 0.95 && then < now * 1.25;
}
