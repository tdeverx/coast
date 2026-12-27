import type { Attachment } from 'svelte/attachments';

/** Hands lengths and colours that only a script knows to the CSS of a piece, by the names its style block gives them. A number is in px. */
export const lay = (what: Record<`--${string}`, string | number | undefined>): Attachment<HTMLElement | SVGElement> => (node) => {
  for (const [name, value] of Object.entries(what)) if (value === undefined) node.style.removeProperty(name); else node.style.setProperty(name, typeof value === 'number' ? `${value}px` : value);
};
