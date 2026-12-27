import type { Attachment } from 'svelte/attachments';
import { pressableMaterial } from './liquid-glass/press-surface';
import { useMaterialScene } from './liquid-glass/scene-context';

/**
 * Lets a piece made of several pieces of glass answer the hand as one: it lifts, gives and stretches as a single glass
 * would, with everything that stands in it. What is pressed in it still answers for itself, and what bounces in it knocks it along.
 * `like` is the size it answers as: something that opens out under the hand gives the largest it gets, so its lift stays the same.
 * `stays` keeps it lifted while something it opened, like a menu, has the pointer. Call it while the piece is being made.
 */
export function useWhole(on: () => boolean, like?: () => { width: number; height: number }, stays?: () => boolean): Attachment<HTMLElement> {
  const scene = useMaterialScene();
  return (node) => {
    const owner = scene?.();
    if (!owner) return;
    const touch = pressableMaterial(node, owner, on, like), stop = new AbortController();
    node.setAttribute('data-lg-flex', '');
    node.addEventListener('pointerdown', touch.down, { signal: stop.signal });
    $effect(() => { node.toggleAttribute('data-whole', on()); if (!on()) touch.settle(); });
    $effect(() => { touch.stay(on() && !!stays?.()); });
    return () => { stop.abort(); touch.destroy(); };
  };
}
