/** Keep the interactive specimen in the sidebar preview area across responsive layouts. */
export function dockPreview(node: HTMLElement, dock?: HTMLDivElement) {
  let placeholder: Comment | undefined;
  function place(target?: HTMLDivElement) {
    if (!target) {
      placeholder?.replaceWith(node);
      placeholder = undefined;
      return;
    }
    if (!placeholder) {
      placeholder = document.createComment('Preview');
      node.before(placeholder);
    }
    if (node.parentNode !== target) target.append(node);
  }
  place(dock);
  return {
    update: place,
    destroy() {
      // The editor's original DOM (including the placeholder) may already be gone.
      // The sidebar itself survives page changes, so remove its portalled node explicitly.
      node.remove();
      placeholder?.remove();
    },
  };
}
