/** Where everything said stands over the newest, in px: how far the foot of each is above it, how far its top, and how high it all is. */
export type Stack = { under: ReadonlyMap<string, number>; over: ReadonlyMap<string, number>; sum: number };

/** Puts them on top of each other, the newest last and at the foot. */
export function stack(ids: string[], high: (id: string) => number): Stack {
  const under = new Map<string, number>(), over = new Map<string, number>();
  let sum = 0;
  for (const id of ids.toReversed()) { under.set(id, sum); sum += high(id); over.set(id, sum); }
  return { under, over, sum };
}

/** How far back it is to be scrolled so that this one stays where it is, by its foot or by its top. Never past the newest. */
export function held(back: number, was: ReadonlyMap<string, number>, now: ReadonlyMap<string, number>, id: string | undefined) {
  const from = id === undefined ? undefined : was.get(id), to = id === undefined ? undefined : now.get(id);
  return from === undefined || to === undefined ? back : Math.max(0, back + to - from);
}

/** How far one that comes in still has to go, when this much of it is there. */
export const togo = ({ under, over }: Stack, id: string, there: number) => Math.max(0, (over.get(id) ?? 0) - (under.get(id) ?? 0) - there);
