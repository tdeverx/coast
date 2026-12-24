// The small places the picture can live. Whoever is on top wins: the hub, then the open card, then the pill or bar.
const rank = ['hub', 'card', 'home'] as const; export type Slot = typeof rank[number];
const slots = new Map<Slot, HTMLElement>();
export const slot = (name: Slot) => (node: HTMLElement) => { slots.set(name, node); return () => { if (slots.get(name) === node) slots.delete(name); }; };
export const place = () => { for (const r of rank) { const el = slots.get(r); if (el?.isConnected) return { name: r, el }; } };
