// How far a page that is on its way in or out is from its place, for whatever in it asks how far down the page it stands.

const off = new WeakMap<Element, number>();
/** Says how far down from its place a page is now, in px. Without a number it stands in it. */
export const turned = (page: Element, by?: number) => { if (by) off.set(page, by); else off.delete(page); };
/** How far down from its place this is, because of the page it is on. Take it off what `getBoundingClientRect` says. */
export const turnedBy = (node: Element) => { const page = node.closest('[data-lg-sheet]'); return (page && off.get(page)) || 0; };
