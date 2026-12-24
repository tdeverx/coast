function itemFrom(target: EventTarget | null, root: HTMLElement) {
  const element = target instanceof Element ? target.closest<HTMLElement>('a, button') : null;
  return element?.parentElement === root ? element : null;
}

/** One measured selection surface shared by navigation and segmented controls. */
export function slidingPill(root: HTMLElement, allowPointerPreview?: () => boolean, followFocus = true) {
  const indicator = document.createElement('span');
  indicator.className = 'sliding-pill-indicator';
  indicator.setAttribute('aria-hidden', 'true');
  root.prepend(indicator);
  let frame = 0;

  function selected() {
    return root.querySelector<HTMLElement>(':scope > [data-indicator]') ?? undefined;
  }

  function move(target = selected()) {
    if (!target) {
      indicator.style.opacity = '0';
      return;
    }
    indicator.style.width = `${target.offsetWidth}px`;
    indicator.style.height = `${target.offsetHeight}px`;
    indicator.style.transform = `translate3d(${target.offsetLeft}px, ${target.offsetTop}px, 0)`;
    indicator.style.opacity = '1';
  }

  function schedule(target?: HTMLElement) {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => move(target));
  }

  const pointerOver = (event: PointerEvent) => {
    if (event.pointerType === 'touch' || allowPointerPreview?.() === false) return;
    const item = itemFrom(event.target, root);
    if (item) schedule(item.matches(':disabled') ? undefined : item);
  };
  const focusIn = (event: FocusEvent) => {
    if (!followFocus) return;
    const item = itemFrom(event.target, root);
    if (item) schedule(item);
  };
  const restore = () => schedule();
  const focusOut = (event: FocusEvent) => {
    if (!root.contains(event.relatedTarget as Node | null)) restore();
  };
  const mutation = new MutationObserver(() => schedule());
  mutation.observe(root, { subtree: true, attributes: true, childList: true, attributeFilter: ['data-indicator'] });
  root.addEventListener('pointerover', pointerOver);
  root.addEventListener('pointerleave', restore);
  root.addEventListener('focusin', focusIn);
  root.addEventListener('focusout', focusOut);
  schedule();

  return { refresh: restore, destroy() {
    cancelAnimationFrame(frame);
    mutation.disconnect();
    root.removeEventListener('pointerover', pointerOver);
    root.removeEventListener('pointerleave', restore);
    root.removeEventListener('focusin', focusIn);
    root.removeEventListener('focusout', focusOut);
    indicator.remove();
  } };
}
