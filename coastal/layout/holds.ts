/** What is set on something for as long as anyone needs it, and how many do. */
const held = new WeakMap<HTMLElement, Map<string, number>>();

/** Something the browser would do by itself is left out while a piece does it: `value` for `property`, until the last who asked lets go. */
export function holds(node: HTMLElement, property: string, value: string) {
  const all = held.get(node) ?? new Map<string, number>();
  held.set(node, all);
  const count = (by: number) => { const many = (all.get(property) ?? 0) + by; all.set(property, many); if (many) node.style.setProperty(property, value); else node.style.removeProperty(property); };
  count(1);
  let free = false;
  return () => { if (!free) count(-1); free = true; };
}
