// The rows of the page that shows every line: what of each part of the universe stands beside the one line, and where.
import type { UniverseTitle } from '#lib/universes/model.js';
import type { Part } from './lines';

export type Row = { id: string; kind: 'part' | 'row' | 'here' | 'ahead'; name?: string; list: UniverseTitle[]; strand?: string; /** It is on the one line too. */ own: boolean; passed: boolean };
type From = { /** Everything in this order, in its order. */ list: readonly UniverseTitle[]; line: readonly UniverseTitle[]; parts: readonly Part[]; next: UniverseTitle; /** What a line is called, where that has to be said. */ name: (strand: string) => string | undefined };

export function rowsOf({ list, line, parts, next, name }: From): Row[] {
  const rows: Row[] = [], place = new Map(list.map((title, at) => [title, at])), at = (title: UniverseTitle) => place.get(title) ?? 0;
  const on = new Set(line), beside = list.filter((title) => !on.has(title)), now = at(next);
  /** By line, in the order they begin. */
  const sorted = (some: readonly UniverseTitle[]) => [...Map.groupBy(some, ({ strand }) => strand).values()];
  const row = (some: UniverseTitle[], own: boolean, passed: boolean): Row => ({ id: `row ${some[0]!.key}`, kind: 'row', name: name(some[0]!.strand), list: some, strand: some[0]!.strand, own, passed });
  const start = parts[0] ? at(parts[0].list[0]!) : 0, early = beside.filter((title) => at(title) < start);
  if (early.length) rows.push({ id: 'early', kind: 'part', name: `Before ${parts[0]!.name}`, list: early, own: false, passed: true }, ...sorted(early).map((some) => row(some, false, true)));
  parts.forEach((part, i) => {
    const from = at(part.list[0]!), until = parts[i + 1] ? at(parts[i + 1]!.list[0]!) : Infinity, others = beside.filter((title) => at(title) >= from && at(title) < until);
    const past = part.list.filter((title) => at(title) < now), ahead = part.list.filter((title) => at(title) >= now);
    if (past.length || ahead[0] !== next) rows.push({ id: part.id, kind: 'part', name: part.name, list: part.list, own: false, passed: past.length > 0 });
    // First what runs beside it, so its lines run on down into the main one.
    const before = ahead.length ? others.filter((title) => at(title) < now) : others, after = others.filter((title) => !before.includes(title));
    if (past.length) rows.push(...sorted(before).map((some) => row(some, false, true))); else after.unshift(...before);
    for (const title of past) { const last = rows.at(-1); if (last?.own && last.kind === 'row' && last.strand === title.strand) last.list.push(title); else rows.push(row([title], true, true)); }
    for (const title of [...ahead, ...after].sort((one, other) => at(one) - at(other))) rows.push({ id: title.key, kind: title === next ? 'here' : 'ahead', list: [title], strand: title.strand, own: on.has(title), passed: false });
  });
  return rows;
}
