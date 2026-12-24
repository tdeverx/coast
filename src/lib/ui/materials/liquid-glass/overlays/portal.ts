/**
 * A Svelte action leaves its placeholder inside the original block. The moved node sits
 * outside Svelte's removal range, so the action owns its removal after an outro.
 */
export function portal(node: HTMLElement, destination?: HTMLElement | null) {
  const marker = node.ownerDocument.createComment('glass-overlay');
  node.before(marker);
  const move = (target?: HTMLElement | null) => {
    if (target && target !== node.parentElement) target.append(node);
    else if (!target && marker.parentNode && node.previousSibling !== marker) marker.after(node);
  };
  move(destination);
  return {
    update: move,
    destroy() {
      node.remove();
      marker.remove();
    },
  };
}
