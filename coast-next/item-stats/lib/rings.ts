/** The lines around everything that is higher than `level`, on a field from 0 to 1 both ways. Give it a size and it gives a path. */
export function rings(field: (x: number, y: number) => number, level: number, cols = 96, rows = 48) {
  const at = Array.from({ length: rows + 3 }, (_, r) => Array.from({ length: cols + 3 }, (_, c) => (r === 0 || c === 0 || r === rows + 2 || c === cols + 2 ? -1 : field((c - 1) / cols, (r - 1) / rows)))), next = new Map<string, { to: string; p: [number, number] }>();
  const key = (c: number, r: number, side: number) => (side === 0 ? `h${c},${r}` : side === 2 ? `h${c},${r + 1}` : side === 3 ? `v${c},${r}` : `v${c + 1},${r}`);
  for (let r = 0; r < rows + 2; r++) for (let c = 0; c < cols + 2; c++) {
    const a = at[r]![c]!, b = at[r]![c + 1]!, d = at[r + 1]![c + 1]!, e = at[r + 1]![c]!, mark = (a > level ? 8 : 0) | (b > level ? 4 : 0) | (d > level ? 2 : 0) | (e > level ? 1 : 0), t = (from: number, to: number) => (level - from) / (to - from);
    const p = (side: number): [number, number] => (side === 0 ? [c + t(a, b), r] : side === 1 ? [c + 1, r + t(b, d)] : side === 2 ? [c + t(e, d), r + 1] : [c, r + t(a, e)]), go = (from: number, to: number) => next.set(key(c, r, from), { to: key(c, r, to), p: p(from) });
    // Always with the high side on the right, so the pieces join.
    ({ 1: () => go(2, 3), 2: () => go(1, 2), 3: () => go(1, 3), 4: () => go(0, 1), 5: () => { go(0, 3); go(2, 1); }, 6: () => go(0, 2), 7: () => go(0, 3), 8: () => go(3, 0), 9: () => go(2, 0), 10: () => { go(3, 2); go(1, 0); }, 11: () => go(1, 0), 12: () => go(3, 1), 13: () => go(2, 1), 14: () => go(3, 2) } as Record<number, () => void>)[mark]?.();
  }
  const all: [number, number][][] = [];
  while (next.size) { const one: [number, number][] = []; let k = next.keys().next().value as string; for (let part = next.get(k); part; part = next.get(k)) { one.push([Math.min(1, Math.max(0, (part.p[0] - 1) / cols)), Math.min(1, Math.max(0, (part.p[1] - 1) / rows))]); next.delete(k); k = part.to; } all.push(one); }
  return (w: number, h: number) => all.map((one) => `M${one.map(([x, y]) => `${(x * w).toFixed(1)} ${(y * h).toFixed(1)}`).join('L')}Z`).join('');
}
