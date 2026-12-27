import type { Tint } from '../materials/theme';
import { wording } from '../tokens/words';

/** What someone made subtitles look like. */
export type Wording = {
  /** In percent of what they are by themselves. */
  size: number;
  /** The colour of the words. `light` is the ink, so over something light it turns dark by itself. */
  tint: Tint;
  /** What they stand on: nothing, a shadow round the letters, a dark the picture comes through, or one of the materials. */
  on: 'none' | 'shadow' | 'dark' | 'clear' | 'glass';
};

/**
 * The lines of some words as they fall on the screen, one after the other: where someone broke them and where they did not fit.
 * Read letter by letter, so words without spaces between them break where the screen broke them.
 */
export function linesOf(node: Node, most: number = wording.lines): string[] {
  const lines: string[] = [], range = document.createRange(), walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  let foot: number | undefined;
  for (let text = walker.nextNode() as Text | null; text; text = walker.nextNode() as Text | null) {
    let at = 0;
    for (const letter of text.data) {
      range.setStart(text, at); range.setEnd(text, at += letter.length);
      const [box] = range.getClientRects();
      // A break has no place of its own, and a space at the end of a line is not on it.
      if (!box || !box.width) { if (lines.length && letter !== '\n') lines[lines.length - 1] += letter; continue; }
      // by hand: a letter that starts below half of the line before is on the next one.
      if (foot === undefined || box.top > foot - box.height / 2) { lines.push(''); foot = box.bottom; }
      lines[lines.length - 1] += letter;
    }
  }
  const all = lines.map((line) => line.trim()).filter(Boolean);
  return all.length > most ? [...all.slice(0, most - 1), all.slice(most - 1).join(' ')] : all;
}
