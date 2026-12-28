// What a universe's page makes of what the server says about it. Nothing is asked from here, and nothing is a look.
import type { Order, Route, Strand, UniverseAnswer, UniverseTitle } from '#lib/universes/model.js';

/** One way through: an order of the universe, only what matters most, or a route. */
export type Choice = { value: string; label: string; kind: 'order' | 'route'; type: string; list: UniverseTitle[]; part: Map<string, string> };
/** A stretch of a line that belongs together, like a phase, an era or a decade. */
export type Part = { id: string; name: string; list: UniverseTitle[] };
/** What from another part of the universe leads up to a title. */
export type Join = { id: string; name: string; strand: string; list: UniverseTitle[] };
export type State = 'seen' | 'ready' | 'away' | 'soon';

export const plural = (count: number, one: string) => `${count.toLocaleString('en-GB')} ${count === 1 ? one : `${one}s`}`;
export const hours = (list: readonly UniverseTitle[]) => list.reduce((sum, { minutes }) => sum + minutes, 0) / 60;
export const stateOf = (title: Pick<UniverseTitle, 'seen' | 'have' | 'out'>, today: string): State => (title.seen ? 'seen' : title.have ? 'ready' : title.out && title.out > today ? 'soon' : 'away');
export const yearOf = ({ out }: Pick<UniverseTitle, 'out'>) => out?.slice(0, 4);
export const daysTo = (out: string, today: string) => Math.round((Date.parse(out) - Date.parse(today)) / 86_400_000);

/** The parts that make up the one line. The others stand beside it, for whoever wants every line. */
export function mainOf(strands: readonly Strand[]): Strand[] {
  const main = strands.filter(({ level }) => level === 'main');
  return main.length ? main : strands.filter(({ hidden }) => !hidden).length ? strands.filter(({ hidden }) => !hidden) : [...strands];
}
/** Everything there is to choose from: the orders, a short one where it leaves something out, and the routes. */
export function choicesOf({ orders, routes, titles, strands }: Pick<UniverseAnswer, 'orders' | 'routes' | 'titles' | 'strands'>): Choice[] {
  const byKey = new Map(titles.map((title) => [title.key, title])), main = new Set(mainOf(strands).map(({ id }) => id));
  const listOf = (keys: readonly string[]) => keys.flatMap((key) => byKey.get(key) ?? []);
  const all = orders.map((order: Order): Choice => ({ value: order.id, label: order.name, kind: 'order', type: order.type, list: listOf(order.steps.map(({ key }) => key)), part: new Map(order.steps.flatMap(({ key, part }) => (part ? [[key, part]] : []))) })).filter(({ list }) => list.length);
  const first = all[0], short = first?.list.filter(({ weight }) => weight === 'essential') ?? [], on = (list: readonly UniverseTitle[]) => list.filter(({ strand }) => main.has(strand)).length;
  // One of two titles is no way through, and all of them is the order itself.
  if (first && on(short) > 1 && on(short) < on(first.list) && !all.some(({ value }) => value === 'essential')) all.push({ value: 'essential', label: 'Essential', kind: 'order', type: 'essential', list: short, part: first.part });
  // Whole shows in a route are said as one title, and in the orders by season.
  const seasons = (key: string) => (byKey.has(key) ? [key] : titles.filter(({ titleId }) => titleId === key).map((title) => title.key));
  return [...all, ...routes.map((route: Route): Choice => ({ value: `route ${route.id}`, label: route.name, kind: 'route', type: route.kind, list: listOf([...new Set(route.keys.flatMap(seasons))]), part: new Map() })).filter(({ list }) => list.length > 1)];
}
/** The titles on the one line. A universe whose own story has nothing in this order is shown with all of it. */
export function lineOf(choice: Choice, strands: readonly Strand[]): UniverseTitle[] {
  if (choice.kind === 'route') return choice.list;
  const main = new Set(mainOf(strands).map(({ id }) => id)), own = choice.list.filter(({ strand }) => main.has(strand));
  return own.length ? own : choice.list;
}
/** Of this many titles, one may stand outside its own phase. */
const STRAYS = 6;
/** In phases or eras where those hold together in this order, and else by decade, or as one. */
export function partsOf(choice: Choice, line: readonly UniverseTitle[], grouped?: Choice): Part[] {
  const by = (name: (title: UniverseTitle) => string | undefined, rest: string) => {
    const runs: Part[] = [];
    for (const title of line) { const called = name(title) ?? runs.at(-1)?.name ?? rest, last = runs.at(-1); if (last?.name === called) last.list.push(title); else runs.push({ id: `part ${called}`, name: called, list: [title] }); }
    return runs;
  };
  const whole = (runs: Part[]) => new Set(runs.map(({ name }) => name)).size === runs.length;
  // A late season of an early phase stands in the phase around it. More than a few of those, and the phases say nothing here.
  const settled = (runs: Part[]): Part[] => {
    let parts = runs, strays = 0;
    while (!whole(parts)) {
      const between = parts.flatMap((_, i) => (i && parts[i - 1]!.name === parts[i + 1]?.name ? [i] : []));
      if (!between.length) return runs;
      const at = between.reduce((least, i) => (parts[i]!.list.length < parts[least]!.list.length ? i : least)), [before, stray, after] = parts.slice(at - 1, at + 2) as [Part, Part, Part];
      strays += stray.list.length;
      parts = [...parts.slice(0, at - 1), { ...before, list: [...before.list, ...stray.list, ...after.list] }, ...parts.slice(at + 2)];
    }
    return strays * STRAYS <= line.length ? parts : runs;
  };
  if (choice.kind !== 'route') {
    const parts = choice.part.size ? choice.part : grouped?.part, runs = parts?.size ? settled(by(({ key }) => parts.get(key), choice.label)) : [];
    if (runs.length > 1 && whole(runs)) return runs;
    const decades = by((title) => yearOf(title) && `${yearOf(title)!.slice(0, 3)}0s`, 'To be announced');
    if (decades.length > 1 && whole(decades)) return decades;
  }
  return [{ id: `part ${choice.value}`, name: choice.label, list: [...line] }];
}
/** The one you are at: what you are in the middle of, else the first one you can watch after what you saw last, and not one that people skip while there is another. */
export function nextOf(line: readonly UniverseTitle[], today: string): UniverseTitle | undefined {
  const begun = line.filter((title) => !title.seen && title.have && title.item && (title.item.kind === 'movie' ? title.item.progress > 0 : (title.item.completedEpisodes ?? 0) > 0));
  const latest = (list: readonly UniverseTitle[]) => list.reduce<UniverseTitle | undefined>((last, title) => ((title.seenAt ?? '') >= (last?.seenAt ?? '') ? title : last), undefined);
  const last = latest(line.filter(({ seen }) => seen)), now = latest(begun);
  if (now && (now.seenAt ?? '') >= (last?.seenAt ?? '')) return now;
  const ready = line.filter((title) => stateOf(title, today) === 'ready'), told = ready.filter(({ weight }) => weight === 'essential' || weight === 'recommended'), after = last ? line.indexOf(last) : -1;
  const on = (list: UniverseTitle[]) => list.find((title) => line.indexOf(title) > after) ?? list[0];
  return on(told) ?? on(ready) ?? line.find(({ seen }) => !seen) ?? line.at(-1);
}
/** What a prep route says to see before a title, where that is not on the line itself. */
export function joinsOf(title: UniverseTitle, routes: readonly Route[], choices: readonly Choice[], line: readonly UniverseTitle[]): Join[] {
  const on = new Set(line);
  return routes.filter(({ target }) => target && (target === title.key || target === title.titleId)).flatMap(({ id, name }) => {
    const list = choices.find(({ value }) => value === `route ${id}`)?.list.filter((one) => !on.has(one)) ?? [];
    return list.length ? [{ id, name, strand: list[0]!.strand, list }] : [];
  });
}
