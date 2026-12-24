/** One thing in a `Flow`. */
export type FlowStep = {
  id: string;
  /** The ways on from it, when there is more than one. What comes after it then stands in those. */
  ways?: FlowWay[];
};
export type FlowWay = { id: string; label: string; steps: FlowStep[] };
/** Where something can come in: after a step, or as the first of one of its ways. */
export type FlowPlace = { after: string; way?: string };

/** Every step in it, the ways included, from the top down. */
export const flat = <T extends FlowStep>(steps: readonly T[]): T[] => steps.flatMap((step) => [step, ...(step.ways ?? []).flatMap((way) => flat(way.steps as T[]))]);

/** The steps something passes when it takes these ways, and the ways themselves as `step/way`. Where no way is named it stops. */
export function passed(steps: readonly FlowStep[], ways: readonly string[]): Set<string> {
  const lit = new Set<string>();
  const go = (steps: readonly FlowStep[]) => {
    for (const step of steps) {
      lit.add(step.id);
      const way = step.ways?.find((way) => ways.includes(`${step.id}/${way.id}`));
      if (way) { lit.add(`${step.id}/${way.id}`); go(way.steps); }
      if (step.ways) return;
    }
  };
  go(steps);
  return lit;
}
