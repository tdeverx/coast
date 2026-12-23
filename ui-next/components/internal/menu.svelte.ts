import { getContext, onMount, setContext, tick } from 'svelte';
import { afterNavigate } from '$app/navigation';
import { useRetention } from '#lib/ui/retention';

const outsideWatchers = new Set<(event: Event) => void>();
function dispatchOutside(event: Event) { for (const watcher of [...outsideWatchers]) watcher(event); }
function watchOutside(watcher: (event: Event) => void) {
  if (!outsideWatchers.size) {
    document.addEventListener('pointerdown', dispatchOutside);
    document.addEventListener('focusin', dispatchOutside);
  }
  outsideWatchers.add(watcher);
  return () => {
    outsideWatchers.delete(watcher);
    if (!outsideWatchers.size) {
      document.removeEventListener('pointerdown', dispatchOutside);
      document.removeEventListener('focusin', dispatchOutside);
    }
  };
}

type MenuOptions = {
  root: () => HTMLDivElement;
  triggerNode: () => HTMLElement;
  surface: () => HTMLDivElement;
  disabled: () => boolean;
  align: () => 'start' | 'end';
  upward: () => boolean;
  openOnHover?: () => boolean | undefined;
  inlinePreview?: boolean;
  onopen?: () => void;
  onclose?: () => void;
};
export type MenuContext = {
  closeAll: (focus?: boolean) => void;
  surface: () => HTMLDivElement;
  side: () => 'left' | 'right';
  showChild: (close: (() => void) | null, drill: boolean) => void;
};
/** One controller for focus, popover positioning, keyboard navigation and nested drill-down. */
export function createMenuController(options: MenuOptions) {
  const retain=useRetention();
  let releaseRetention:(()=>void)|undefined;
  const parent = getContext<MenuContext | undefined>('coast-context-menu');
  let stopWatching: (() => void) | undefined;
  let startWatching = () => {};
  let open = $state(!!options.inlinePreview);
  let compact = $state(false);
  let modeQuery: MediaQueryList | undefined;
  let childHidden = $state(false);
  let childClose: (() => void) | null = null;
  let hoverOpened = false;
  let hoverDismiss: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;
  let devicePixelRatio = 0;
  let side: 'left' | 'right' = 'right';
  let search = '';
  let lastTyped = 0;
  let point: { x: number; y: number } | undefined;
  let returnFocus: HTMLElement | null = null;
  let disposed = false;
  function openAt(position: { x: number; y: number }) {
    if (disposed) return;
    point = position;
    returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    openMenu(true);
    place();
  }

  function cancelHoverDismiss() {
    clearTimeout(hoverDismiss);
    hoverDismiss = undefined;
  }

  function hoverTrigger(event: PointerEvent) {
    if (!(options.openOnHover?.() ?? !!parent) || parent && (modeQuery?.matches ?? compact) || event.pointerType !== 'mouse') return;
    cancelHoverDismiss();
    openMenu(false, false, true);
  }

  function leaveHover(event: PointerEvent) {
    if (!hoverOpened || event.pointerType !== 'mouse') return;
    cancelHoverDismiss();
    // Leave time to cross the gap between the trigger and its flyout.
    hoverDismiss = setTimeout(() => {
      hoverDismiss = undefined;
      const focused = document.activeElement;
      if (options.surface()?.contains(focused) && focused?.matches(':focus-visible')) return;
      closeMenu();
    }, 120);
  }

  function closeMenu(focus = false) {
    if (!open) return;
    cancelHoverDismiss();
    hoverOpened = false;
    for (const child of options.root()?.querySelectorAll<HTMLElement>('[popover]:popover-open') ?? [])
      child.hidePopover();
    if (options.inlinePreview && !disposed) return;
    open = false;
    releaseRetention?.(); releaseRetention=undefined;
    options.onclose?.();
    stopWatching?.();
    stopWatching = undefined;
    childClose = null;
    childHidden = false;
    parent?.showChild(null, false);
    if (focus) {
      const previousFocus = returnFocus;
      // A compact submenu hides its parent. Wait for that parent to render
      // again before returning focus to the submenu trigger.
      const restoreFocus = () => {
        if (!disposed && !open)
          (previousFocus?.isConnected ? previousFocus : options.triggerNode())?.focus({ preventScroll: true });
      };
      if (parent && compact) void tick().then(restoreFocus);
      else restoreFocus();
    }
    point = undefined;
    returnFocus = null;
  }
  function closeAll(focus = false) {
    if (parent) parent.closeAll(focus);
    else closeMenu(focus);
  }
  setContext<MenuContext>('coast-context-menu', {
    closeAll,
    surface: () => options.surface(),
    side: () => side,
    showChild(close, drill) {
      if (close && childClose && childClose !== close) childClose();
      childClose = close;
      childHidden = !!close && drill;
    },
  });
  const closeFromParent = () => closeMenu();

  function place() {
    if (disposed || !open || !options.surface()?.matches(':popover-open') || !options.triggerNode()) return;
    const ratio = window.devicePixelRatio || 1;
    if (ratio !== devicePixelRatio) {
      devicePixelRatio = ratio;
      options.surface().style.setProperty('--menu-device-pixel', `${1 / ratio}px`);
    }
    const anchor = options.triggerNode().getBoundingClientRect();
    const menu = options.surface().getBoundingClientRect();
    const gap = 16;
    const snapToScreenPixel = (value: number) => Math.round(value * ratio) / ratio;
    if (parent) {
      const parentSurface = parent.surface();
      if (!parentSurface) return;
      const parentBounds = parentSurface.getBoundingClientRect();
      const overlap = 6;
      const right = parentBounds.right - overlap;
      const leftEdge = parentBounds.left - menu.width + overlap;
      side =
        parent.side() === 'left'
          ? leftEdge >= gap
            ? 'left'
            : 'right'
          : right + menu.width <= window.innerWidth - gap
            ? 'right'
            : 'left';
      const left = compact ? parentBounds.left : side === 'right' ? right : leftEdge;
      const top = compact ? parentBounds.top : anchor.top - 4;
      options.surface().style.left = `${snapToScreenPixel(Math.max(gap, Math.min(window.innerWidth - menu.width - gap, left)))}px`;
      options.surface().style.top = `${snapToScreenPixel(Math.max(gap, Math.min(window.innerHeight - menu.height - gap, top)))}px`;
      return;
    }
    const left = Math.max(
      gap,
      Math.min(
        window.innerWidth - menu.width - gap,
        point ? point.x : options.align() === 'start' ? anchor.left : anchor.right - menu.width
      )
    );
    const triggerGap = options.openOnHover?.() ? 4 : gap;
    const preferred = point
      ? point.y
      : options.upward()
        ? anchor.top - menu.height - triggerGap
        : anchor.bottom + triggerGap;
    const alternate = point
      ? point.y - menu.height
      : options.upward()
        ? anchor.bottom + triggerGap
        : anchor.top - menu.height - triggerGap;
    const top =
      preferred >= gap && preferred + menu.height <= window.innerHeight - gap
        ? preferred
        : Math.max(gap, Math.min(window.innerHeight - menu.height - gap, alternate));
    options.surface().style.left = `${snapToScreenPixel(left)}px`;
    options.surface().style.top = `${snapToScreenPixel(top)}px`;
  }
  function schedulePlace() {
    if (disposed || !open) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(place);
  }
  function controls() {
    if (!options.surface()) return [];
    return [
      ...options.surface().querySelectorAll<HTMLElement>('[role^="menuitem"], [data-menu-focus]'),
    ].filter(
      (node) =>
        node.closest('[role="menu"],dialog,[role="dialog"]') === options.surface() &&
        !node.matches(':disabled') &&
        node.getClientRects().length > 0 &&
        getComputedStyle(node).visibility !== 'hidden'
    );
  }
  async function focusFirst(last = false) {
    await tick();
    if (disposed || !open) return;
    focusItem(last);
    schedulePlace();
  }
  function focusItem(last = false) {
    const items = controls();
    const item = last ? items.at(-1) : items[0];
    // A selected search branch can open before its first result arrives.
    (item ?? (options.openOnHover?.() === false ? options.surface() : undefined))?.focus({ preventScroll: true });
  }
  function openMenu(focus = false, last = false, fromHover = false) {
    if (disposed || options.disabled() || !options.surface() || !options.triggerNode()) return;
    if (!open) {
      hoverOpened = fromHover;
      compact = modeQuery?.matches ?? compact;
      parent?.showChild(closeFromParent, compact);
      options.surface().showPopover();
      releaseRetention=retain();
      open = true;
      startWatching();
      place();
      // Children mount with the open state. Position their real bounds before
      // the first paint, rather than waiting for a ResizeObserver frame.
      void tick().then(place);
      options.onopen?.();
    }
    if (focus || parent && compact) {
      hoverOpened = false;
      cancelHoverDismiss();
      void focusFirst(last);
    }
  }
  function triggerKey(event: KeyboardEvent) {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      closeMenu(true);
      return;
    }

    const vertical = event.key === 'ArrowDown' || event.key === 'ArrowUp';
    if (parent && event.key === 'ArrowRight' || vertical && (!parent || options.openOnHover?.() !== false)) {
      event.preventDefault();
      event.stopPropagation();
      openMenu(true, event.key === 'ArrowUp');
    }
  }
  function menuKey(event: KeyboardEvent) {
    if (!(event.target instanceof Element) || event.target.closest('[role="menu"],dialog,[role="dialog"]') !== options.surface()) return;

    if (event.key === 'Escape' || parent && event.key === 'ArrowLeft' && !event.target.closest('[data-menu-interactive]')) {
      event.preventDefault();
      event.stopPropagation();
      closeMenu(true);
      return;
    }
    if (event.target.matches('input, select, textarea')) return;
    if (event.key === 'Tab') {
      closeAll(true);
      return;
    }
    if (event.key === 'ArrowRight' && event.target.closest('[aria-haspopup="menu"]')) {
      event.preventDefault();
      (event.target.closest('[aria-haspopup="menu"]') as HTMLElement).click();
      return;
    }

    if (event.key.length === 1 && (/\S/).test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey && !event.target.closest('[data-menu-interactive]')) {
      const now = Date.now();
      search = (now - lastTyped < 700 ? search : '') + event.key.toLowerCase();
      lastTyped = now;
      const items = controls();
      const current = items.indexOf(document.activeElement as HTMLElement);
      const ordered = [...items.slice(current + 1), ...items.slice(0, current + 1)];
      const match = ordered.find((item) =>
        item.textContent?.trim().toLowerCase().startsWith(search)
      );
      if (match) {
        event.preventDefault();
        match.focus({ preventScroll: true });
        match.scrollIntoView({ block: 'nearest' });
      }
      return;
    }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      const items = controls();
      const index = items.indexOf(document.activeElement as HTMLElement);
      const next =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? items.length - 1
            : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items[next]?.focus({ preventScroll: true });
      items[next]?.scrollIntoView({ block: 'nearest' });
    }
  }
  function action(event: MouseEvent) {
    const control = event.target instanceof Element ? event.target.closest('a,button') : null;
    if (
      !control ||
      control.closest('[role="menu"],dialog,[role="dialog"]') !== options.surface() ||
      control.hasAttribute('data-menu-keep-open')
    )
      return;
    const focus = options.root()?.contains(document.activeElement) ?? false;
    queueMicrotask(() => { if (!disposed) closeAll(focus); });
  }

  afterNavigate(({ shallow }) => {
    if (shallow) return;

    return closeMenu();
  });

  onMount(() => {
    if (options.inlinePreview) {
      options.onopen?.();
      return () => { disposed = true; closeMenu(); };
    }
    const query = modeQuery = window.matchMedia('(max-width: 640px), (hover: none)');
    const updateMode = () => {
      compact = query.matches;
      if (open && parent) parent.showChild(closeFromParent, compact);
      schedulePlace();
    };
    updateMode();
    const outside = (event: Event) => {
      const root = options.root();
      if (open && root && event.target instanceof Node && !root.contains(event.target)) closeMenu();
    };
    startWatching = () => {
      if (disposed || stopWatching) return;
      updateMode();
      query.addEventListener('change', updateMode);
      const observer = new ResizeObserver(schedulePlace);
      observer.observe(options.surface());
      observer.observe(options.triggerNode());
      const releaseOutside = watchOutside(outside);
      window.addEventListener('resize', schedulePlace);
      window.addEventListener('scroll', schedulePlace, true);
      stopWatching = () => {
        observer.disconnect();
        query.removeEventListener('change', updateMode);
        releaseOutside();
        cancelAnimationFrame(frame);
        window.removeEventListener('resize', schedulePlace);
        window.removeEventListener('scroll', schedulePlace, true);
      };
    };
    if (open) startWatching();
    return () => {
      disposed = true;
      closeMenu();
      cancelAnimationFrame(frame);
      stopWatching?.();
      startWatching = () => {};
    };
  });

  return {
    get open() { return open; },
    get nested() { return !!parent; },
    get compact() { return open ? compact : modeQuery?.matches ?? compact; },
    get childHidden() { return childHidden; },
    openAt, focusFirst, close: closeMenu, closeAll, openMenu, triggerKey, menuKey, action,
    hoverTrigger, leaveHover, cancelHoverDismiss,
    toggle(event: ToggleEvent) { if (disposed) return; if (event.newState === 'closed') closeMenu(); else { releaseRetention??=retain();open = true; startWatching(); schedulePlace(); } },
  };
}
