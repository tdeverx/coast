import type { Attachment } from 'svelte/attachments';
import { rootToken } from '../tokens/root';
import { pointed } from './pointed';

/** One step is `--opacity-hover`. Pointing at something is one, holding it down is three. Something that is on keeps one. by hand: steps, see tokens/ink.css */
const PRESS = 3;
/** What is tinted holds as much as something else does while it is held down, and answers on top of that. */
export const TINTED = PRESS;
/** A tint in a colour holds less, so that it stays a tint of what is behind it, and answers in one step more than the rest. */
export const deepOf = (steps: number, coloured: boolean, off: boolean) => (off ? 1 : coloured ? TINTED - 1 + steps + Math.sign(steps) : TINTED + steps);

/**
 * How far something answers, in steps: pointed at, reached by keyboard, held down, or on.
 * Every surface answers through this, so the same state looks the same everywhere. Attach `watch` to what is pressed.
 */
export function useAnswer(live: () => boolean, on: () => boolean) {
  let over = $state(false), focus = $state(false), down = $state(false);
  const steps = $derived(!live() ? 0 : down ? PRESS : Number(on()) + Number(over || focus));
  const watch: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop, view = node.ownerDocument.defaultView!;
    const listen = (target: EventTarget, names: string[], act: (event: Event) => void) => { for (const name of names) target.addEventListener(name, act, { signal }); };
    const past = pointed(node, (is) => { over = is; });
    listen(node, ['focusin'], (event) => { focus = (event.target as Element).matches(':focus-visible'); });
    // The browser also says this while it takes a focused button off the page, and nothing may change just then.
    listen(node, ['focusout'], () => queueMicrotask(() => { if (!signal.aborted) focus = down = false; }));
    listen(node, ['pointerdown'], (event) => { if ((event as PointerEvent).button === 0) down = true; });
    listen(node, ['keydown'], (event) => { if (['Enter', ' '].includes((event as KeyboardEvent).key)) down = true; });
    listen(view, ['pointerup', 'pointercancel', 'keyup', 'blur'], () => { down = false; });
    return () => { stop.abort(); past(); };
  };
  return { watch, get steps() { return steps; } };
}

/** How much of the ink the text and icons in it let through, for `data-ink`. The levels are in tokens/ink.css. `coloured`: it stands on a tint of its own colour, so all of the ink is needed to read it. */
export const inkOf = (steps: number, off = false, coloured = false) => (off ? 'off' : steps >= PRESS ? 'press' : coloured ? 'whole' : steps ? 'over' : 'rest');

/** The tint for so many steps, as the glass takes it: in the ink of where it stands, or in a colour. `on` is what the rest of it is. */
export function tintOf(steps: number, node: Element | undefined, colour?: string, on = 'transparent') {
  if (!steps || !node) return undefined;
  // The share is the same everywhere. The ink is not: words on a light body have a dark one.
  const share = parseFloat(rootToken('--opacity-hover')) * steps, ink = () => (node === document.documentElement ? rootToken('--ink') : getComputedStyle(node).getPropertyValue('--ink').trim());
  return `color-mix(in srgb, ${colour ?? ink()} ${share}%, ${on})`;
}
