// What an automation is made of, and everything that can be done to it: put a block in, take one out, and say why one does not fit.

/** A way on from a step, and a place between steps. The same shapes as the kit's canvas takes. */
export type FlowWay = { id: string; label: string };
export type FlowPlace = { after: string; way?: string };
/** Every step, from the top down. */
export const flat = (steps: readonly Step[]): Step[] => steps.flatMap((step) => [step, ...(step.ways ?? []).flatMap((way) => flat(way.steps))]);
import { aboutWords, all, blockOf, open, says, type About, type Block, type Option, type Scope, type Value } from './blocks';

export type Step = {
  id: string;
  block: string;
  set: Record<string, Value>;
  /** What an option is called outside the canvas, for the ones worth changing there. */
  plain?: Record<string, string>;
  ways?: (FlowWay & { steps: Step[] })[];
};
/** A name nothing else has, also not what was saved before. */
export const another = (name: string) => `${name}-${Math.random().toString(36).slice(2, 8)}`;
type Made = { set?: Record<string, Value>; plain?: Record<string, string>; ways?: Record<string, Step[]>; id?: string; may?: ReadonlySet<Scope> };
/** A step of this block, as it comes, or with something set. */
export function made(block: string, { set = {}, plain, ways = {}, id = another(block), may = all }: Made = {}): Step {
  const of = blockOf(block);
  return {
    id, block, plain,
    set: { ...Object.fromEntries((of.options ?? []).map((option) => [option.id, option.kind === 'choice' && !open(option.options, may).some(({ value }) => value === option.start) ? open(option.options, may)[0].value : option.start])), ...set },
    ways: of.ways?.map(({ value, label }) => ({ id: value, label, steps: ways[value] ?? [] })),
  };
}

/** The same step once more, with everything after it in its ways. */
export const again = (step: Step): Step => ({ ...(JSON.parse(JSON.stringify(step)) as Step), id: another(step.block), ways: step.ways?.map((way) => ({ ...way, steps: way.steps.map(again) })) });

type Found = { list: Step[]; at: number; before: Step[] };
/** Where a step stands, and everything that happened before it. */
export function find(steps: Step[], id: string, before: Step[] = []): Found | undefined {
  for (const [at, step] of steps.entries()) {
    if (step.id === id) return { list: steps, at, before: [...before, ...steps.slice(0, at)] };
    for (const way of step.ways ?? []) {
      const found = find(way.steps, id, [...before, ...steps.slice(0, at + 1)]);
      if (found) return found;
    }
  }
}
/** The question that keeping something for later goes back to. */
export const askedBefore = (steps: Step[], step: Step) => find(steps, step.id)?.before.findLast(({ block }) => block === 'keep');
const given = (before: Step[]) => new Set<About>(before.flatMap((step) => blockOf(step.block).gives ?? []));
const asked = (before: Step[]) => before.some((step) => blockOf(step.block).as === 'Ask');

/** Why a block cannot stand after these, or nothing when it can. */
export function against(block: Block, before: Step[]): string | undefined {
  if (block.needs && !given(before).has(block.needs)) return `Needs a ${aboutWords[block.needs]}`;
  if (block.final && !asked(before)) return 'Only after asking someone';
}
/** The same for a place on the canvas. */
export function againstAt(block: Block, steps: Step[], { after }: FlowPlace): string | undefined {
  const { list, before, at } = find(steps, after)!;
  return against(block, [...before, list[at]]);
}
/** Puts a block in at a place. When it splits, what came after it goes on in its first way. */
export function put(steps: Step[], place: FlowPlace, block: string, may = all) {
  const { list, at } = find(steps, place.after)!, step = made(block, { may });
  const into = place.way ? list[at].ways!.find(({ id }) => id === place.way)!.steps : list, from = place.way ? 0 : at + 1;
  if (step.ways && from < into.length) step.ways[0].steps = into.splice(from);
  into.splice(from, 0, step);
  return step;
}
/** Takes a step out. What stood in its first way that had anything takes its place. */
export function take(steps: Step[], id: string) {
  const { list, at } = find(steps, id)!;
  list.splice(at, 1, ...(list[at].ways?.find((way) => way.steps.length)?.steps ?? []));
}
/** What a step is set to, in a few words for the canvas. What limits nothing is left out. */
export function short(step: Step): string {
  const lower = (words: string) => (/^([A-Z]\w+day|Seerr|Trakt)/.test(words) ? words : words.replace(/^./, (first) => first.toLowerCase()));
  const said = (blockOf(step.block).options ?? []).flatMap((option): { words: string; named?: boolean }[] => {
    const now = step.set[option.id];
    if (option.kind === 'switch') return now ? [{ words: option.label }] : [];
    if (!now.toString()) return [];
    return [{ words: option.alone || option.kind === 'text' ? says(option, now) : `${option.label} ${lower(says(option, now))}`, named: option.kind === 'zone' }];
  });
  return said.map(({ words, named }, i) => (i && !named ? lower(words) : words)).join(', ');
}
/** The steps that no longer get what they need, like after one before them was taken out, and why. */
export function troubles(steps: Step[]): Map<string, string> {
  const found = new Map<string, string>();
  for (const step of flat(steps)) {
    const why = against(blockOf(step.block), find(steps, step.id)!.before)
      // Jellyfin always keeps someone to a library, so nobody is left without one.
      ?? (step.block === 'access-to' && step.set.do === 'take-away' && (step.set.what as string[]).includes('every-library') ? 'Every library can only be given' : undefined);
    if (why) found.set(step.id, why);
  }
  return found;
}
/** Whether it can be turned on: it starts, does something, and everything in it fits. */
export function lacks(steps: Step[]): string | undefined {
  if (!steps.length) return 'Choose what starts it first.';
  if (!flat(steps).some((step) => blockOf(step.block).as === 'Then')) return 'It doesn’t do anything yet.';
  if (troubles(steps).size) return 'A step doesn’t fit where it stands.';
}
/** Everything it touches, through its blocks and through what they are set to. Whoever makes or turns it on needs all of these. */
export const touches = (steps: Step[]) => new Set<Scope>(flat(steps).flatMap((step) => {
  const { scope, options = [] } = blockOf(step.block);
  return [scope, ...options.flatMap((option) => (option.kind === 'choice' ? option.options.filter(({ value }) => value === step.set[option.id]).map(({ scope }) => scope) : []))].filter((one) => !!one) as Scope[];
}));
/** The few options that are worth changing without the canvas. */
export const plain = (steps: Step[]): { step: Step; option: Option; label: string }[] =>
  flat(steps).flatMap((step) => Object.entries(step.plain ?? {}).map(([id, label]) => ({ step, label, option: blockOf(step.block).options!.find((option) => option.id === id)! })));

