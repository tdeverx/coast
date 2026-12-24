import type { PressFrame } from './press';

/**
 * Glass that grows as far to the sides as up and down would stretch the words in it. So what is in it only grows as much
 * as its longest side does, and keeps its shape. A round piece is not touched, and neither is what a pull does.
 */
export function keepWords(node: HTMLElement, frame?: PressFrame, w = 1, h = 1) {
  const grown = (frame as { grown?: number } | undefined)?.grown ?? 0, x = 1 + grown / w, y = 1 + grown / h, least = Math.min(x, y);
  const next = Math.abs(x - y) < 1e-4 ? '' : `scale(${least / x},${least / y})`;
  for (const inside of node.querySelectorAll<HTMLElement>(':scope > .inside')) if (inside.style.transform !== next) inside.style.transform = next;
}
