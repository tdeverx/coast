<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { createSpring, type GlassSurfaceHandle, type Shape } from '../vendor';
  import { cubicBezier, springSet, springTo, stepSpring } from '../vendor/core/spring';
  import { createMorph, type Morph } from '../vendor/motion/menu';
  import { runOf, inWindow } from '../compositions/tool-run';
  import { animatePanelMorph, holdControls, menuBody, resetTrigger, syncFaceProxy, type PanelGeometry } from './panel-morph';
  import { animateSubmenu, recede, submenuFrame, SEED, DISMISS_MS } from './submenu-motion';
  import { animateDialog, type DialogMotion } from './dialog-motion';
  import { animatePopover } from './popover-motion';
  import { prefersReducedMotion, runMotion } from './motion-bridge';
  import { useMaterialScene } from '../scene-context';
  import { fixedContainer, frameOf, intoFrame } from './frame';
  import { portal } from './portal';
  import { calloutShapes, headingInto, placePanel, tipRect } from './geometry';
  import { ownedOverlay, pushOverlay, requireOverlay, submenuOf, topOverlay, type GlassMenuPopupProps } from './state';

  type Props = GlassMenuPopupProps & {
    mode: 'menu' | 'listbox' | 'dialog' | 'popover';
    placement?: 'center' | 'bottom'; contained?: boolean; backdrop?: boolean; autoFocus?: boolean;
    arrow?: boolean; replaceTrigger?: boolean; alignItem?: boolean; sheet?: boolean;
  };
  let { mode, placement = 'center', contained = false, backdrop = true, autoFocus = true,
    arrow = false, replaceTrigger = false, alignItem = false, sheet = false, children, container,
    side = 'bottom', align = 'start', offset = 0, alignOffset = 0, radius = 32,
    width, maxHeight = 532, material, tint, appearance, adaptive,
    style, onkeydown, onpointerdown, onpointermove, onpointerleave, ...rest }: Props = $props();
  const overlay = requireOverlay();
  const scene = useMaterialScene();
  let shell = $state.raw<HTMLDivElement>();
  let panel = $state.raw<HTMLDivElement>();
  let content = $state.raw<HTMLDivElement>();
  let handle = $state.raw<GlassSurfaceHandle>();
  let mask = $state.raw<HTMLDivElement>();
  let faceProxy = $state.raw<HTMLDivElement>();
  let scrim = $state.raw<HTMLDivElement>();
  let shown = $state(false);
  let lastPoint: { x: number; y: number } | null = null;
  let pendingRow: HTMLElement | null = null;
  let switchTimer: ReturnType<typeof setTimeout> | undefined;
  let active = $state.raw<HTMLElement>();
  const geometry: { current: PanelGeometry | null } = { current: null };
  const popupTint = { get current() { return tint; } };
  const dialogMotion: { current: DialogMotion | null } = { current: null };
  const calloutHeld: { current: Shape[] | null } = { current: null };
  let morph: Morph | undefined;
  let pointOfMorph: typeof overlay.point;
  let submenuProgress = createSpring(0);
  let popoverProgress = createSpring(0);
  let alignedScroll = false;
  let focusPointer = $state(false);
  let readyToOpen = false;
  let top = $state(0), left = $state(0), z = $state(45);
  const popupX = createSpring(0), popupY = createSpring(0);
  let hasPopupPosition = false;
  let stopPlacement: (() => void) | undefined;
  let actualWidth = $state(0), actualHeight = $state(0);
  let actualSide = $state<Exclude<typeof side, 'auto'>>('bottom');
  let placed = $state(false);
  let scrollTop = $state(false), scrollBottom = $state(false);
  let activation = 0;
  let typed = '', typedAt = 0;
  const stacked = $derived(overlay.presentation === 'stack');
  const covered = $derived(overlay.activeChild?.open && overlay.activeChild.presentation === 'stack');
  const modal = $derived(mode === 'dialog');
  const menu = $derived(mode === 'menu' || mode === 'listbox');
  const border = $derived(`border-radius:${radius}px;--lg-menu-radius:${radius}px;`);

  function items(node: HTMLElement) {
    return Array.from(node.querySelectorAll<HTMLElement>('[data-lg-menu-item]:not([aria-disabled=true])'))
      .filter((item) => item.closest('[data-overlay-panel]') === node && item.getClientRects().length);
  }
  function tabbables(node: HTMLElement) {
    return Array.from(node.querySelectorAll<HTMLElement>('button,a[href],input,select,textarea,[tabindex],[contenteditable=true]'))
      .filter((el) => !el.matches(':disabled,[aria-disabled=true],[inert]') && el.tabIndex >= 0 && el.getClientRects().length);
  }
  function focusItem(item: HTMLElement | undefined) {
    if (!item) return;
    active?.removeAttribute('data-lg-menu-active');
    active?.style.removeProperty('--lg-row-tint');
    active = item;
    item.setAttribute('data-lg-menu-active', '');
    if (item.dataset.lgTint) item.style.setProperty('--lg-row-tint', item.dataset.lgTint);
    item.focus({ preventScroll: true });
    if (!content) return;
    const row = item.getBoundingClientRect(), clip = content.getBoundingClientRect();
    if (row.top < clip.top + 4) content.scrollTop -= clip.top + 4 - row.top;
    else if (row.bottom > clip.bottom - 4) content.scrollTop += row.bottom - clip.bottom + 4;
  }
  function scrollState() {
    if (!content) return;
    scrollTop = content.scrollTop > 2;
    scrollBottom = content.scrollTop + content.clientHeight < content.scrollHeight - 2;
  }
  function placePopover(x: number, y: number, explicit: boolean) {
    const motion = [ [popupX, x], [popupY, y] ] as const;
    const paint = () => { left = popupX.value; top = popupY.value; };
    if (explicit && hasPopupPosition && !prefersReducedMotion()) {
      for (const [axis, target] of motion)
        if (axis.target !== target) springTo(axis, target, { dampingRatio: .9, response: .34 });
    } else {
      for (const [axis, target] of motion) {
        if (hasPopupPosition && axis.active) {
          axis.value += target - axis.target;
          axis.target = target;
        } else springSet(axis, target);
      }
    }
    hasPopupPosition = true;
    paint();
    const owner = scene?.() ?? null;
    if (stopPlacement || (!popupX.active && !popupY.active)) return;
    const release = owner && panel ? holdControls(owner, panel) : undefined;
    let last = performance.now();
    const stop = runMotion(owner, (now) => {
      const dt = Math.max(0, now - last) / 1000;
      last = Math.max(last, now);
      stepSpring(popupX, dt); stepSpring(popupY, dt);
      paint();
      if (popupX.active || popupY.active) return true;
      release?.();
      stopPlacement = undefined;
      return false;
    }, true);
    stopPlacement = () => { stop(); release?.(); stopPlacement = undefined; };
  }
  function position(explicit = false) {
    if (!panel || !shell || modal || !readyToOpen) return;
    const frame = frameOf(fixedContainer(shell));
    const trigger = overlay.trigger;
    if (mode === 'popover' && trigger) {
      const seen = trigger.getBoundingClientRect();
      if (seen.bottom < 0 || seen.right < 0 || seen.top > window.innerHeight || seen.left > window.innerWidth) {
        placed = false;
        return;
      }
    }
    const point = overlay.presentation ? null : overlay.point;
    const keepTrigger = mode === 'listbox' && !alignItem || mode === 'popover' && !replaceTrigger;
    let anchor = point ? intoFrame(frame, { left: point.x, top: point.y, width: 0, height: 0 })
      : trigger ? intoFrame(frame, trigger.getBoundingClientRect()) : { x: frame.width / 2, y: frame.height / 2, width: 0, height: 0 };
    const run = trigger && !point && !overlay.presentation && !keepTrigger && !scene?.()?.error ? runOf(trigger) : null;
    const drop = run ? { x: anchor.x + anchor.width / 2, y: anchor.y + anchor.height / 2 } : null;
    const inScreen = run ? inWindow(run.rect, run.bar) : null;
    const pill = inScreen && intoFrame(frame, { left: inScreen.x, top: inScreen.y, width: inScreen.width, height: inScreen.height });
    const nextSide = side === 'auto' ? anchor.y + anchor.height > frame.height - anchor.y ? 'top' : 'bottom' : side;
    if (run && pill) {
      const ends = nextSide === 'top' || nextSide === 'bottom';
      const right = run.tools.at(-1)?.contains(trigger) && ends ? pill.x + pill.width : anchor.x + anchor.width;
      const left = run.tools[0]?.contains(trigger) && ends ? pill.x : anchor.x;
      anchor = ends ? { x: left, y: pill.y, width: right - left, height: pill.height } : { ...anchor, x: pill.x, width: pill.width };
    }
    const parent = overlay.presentation && overlay.parent?.panel;
    if (parent && trigger) {
      const parentAt = intoFrame(frame, parent.getBoundingClientRect());
      const scroller = trigger.closest<HTMLElement>('[data-lg-menu-content]');
      const rowAt = intoFrame(frame, trigger.getBoundingClientRect());
      const y = scroller && trigger.offsetParent === scroller ? parentAt.y + trigger.offsetTop - scroller.scrollTop : rowAt.y;
      anchor = { x: parentAt.x, width: parent.offsetWidth || parentAt.width, y: stacked ? y - 10 : y, height: trigger.offsetHeight };
    }
    panel.style.setProperty('--lg-anchor-width', String(anchor.width) + 'px');
    const w = Math.max(0, Math.min(frame.width - 16, stacked ? anchor.width : panel.offsetWidth));
    const h = Math.max(0, Math.min(maxHeight, frame.height - 16, (content?.scrollHeight ?? panel.offsetHeight)));
    const rtl = getComputedStyle(panel).direction === 'rtl';
    const direction = stacked ? 'bottom' : nextSide;
    const logical = rtl && (direction === 'top' || direction === 'bottom') && align !== 'center' ? align === 'start' ? 'end' : 'start' : align;
    const inset = stacked ? 0 : overlay.presentation ? alignOffset - 6 : alignOffset;
    const flow = keepTrigger || overlay.presentation === 'side' ? 'beside' : 'over';
    const size = { width: w, height: h };
    let position = placePanel(anchor, size, direction, point || stacked ? 'start' : logical, point || stacked ? 0 : offset, inset, flow, frame);
    if (mode === 'popover' && !replaceTrigger) {
      if (position.side === 'left' || position.side === 'right') {
        const room = (position.side === 'left' ? anchor.x : frame.width - anchor.x - anchor.width) - offset - 8;
        if (room < w) position = placePanel(anchor, size, 'bottom', logical, offset, 0, flow, frame);
      }
      if (position.side === 'top' || position.side === 'bottom') {
        const room = (position.side === 'top' ? anchor.y : frame.height - anchor.y - anchor.height) - offset - 8;
        if (room < h) position = placePanel(anchor, { width: w, height: Math.max(0, room) }, position.side, logical, offset, 0, flow, frame);
      }
    }
    const usedHeight = Math.floor(position.maxHeight);
    let y = position.top;
    if (stacked) y = Math.max(8, Math.min(frame.height - usedHeight - 8, anchor.y));
    if (alignItem && mode === 'listbox' && content) {
      const selected = content.querySelector<HTMLElement>('[aria-selected=true]') ?? items(panel)[0];
      if (selected) {
        if (!alignedScroll && content.scrollHeight > usedHeight) {
          alignedScroll = true;
          content.scrollTop = Math.max(0, Math.min(content.scrollHeight - usedHeight,
            selected.offsetTop + selected.offsetHeight / 2 - usedHeight / 2));
        }
        y = Math.max(8, Math.min(frame.height - usedHeight - 8,
          anchor.y + (anchor.height - selected.offsetHeight) / 2 - selected.offsetTop + content.scrollTop));
      }
    }
    const nextLeft = Math.round(position.left);
    const nextTop = Math.round(y);
    if (mode === 'popover') placePopover(nextLeft, nextTop, explicit);
    else { left = nextLeft; top = nextTop; }
    actualWidth = w;
    actualHeight = usedHeight;
    actualSide = position.side;
    placed = true;
    const source = pill ?? anchor;
    let button = { ...source, x: source.x - nextLeft, y: source.y - nextTop };
    if (mode === 'listbox' && !alignItem) {
      const cx = Math.min(w, Math.max(0, button.x + button.width / 2));
      const cy = Math.min(usedHeight, Math.max(0, button.y + button.height / 2));
      if (position.side === 'bottom' || position.side === 'top') button = { x: cx, y: position.side === 'bottom' ? 0 : usedHeight, width: 0, height: 0 };
      else button = { x: position.side === 'right' ? 0 : w, y: cy, width: 0, height: 0 };
    }
    geometry.current = { panel: { x: 0, y: 0, width: w, height: usedHeight }, button, side: position.side,
      drop: drop ? { x: drop.x - nextLeft, y: drop.y - nextTop } : undefined };
    if (mode === 'popover') {
      const fallback = !scene?.() || scene?.()?.error;
      panel.style.transformOrigin = replaceTrigger && fallback ? '0px 0px' :
        `${button.x + button.width / 2}px ${button.y + button.height / 2}px`;
    }
    if (faceProxy && !point && !overlay.presentation && !keepTrigger && trigger) syncFaceProxy(faceProxy, button, trigger);
    scrollState();
    scene?.()?.requestFrame();
  }

  function paintFace(trigger: HTMLElement, host: HTMLElement) {
    const face = trigger.querySelector('[data-lg-menu-face]') ?? trigger.querySelector('[data-lg-button-face]');
    if (!face) return;
    const duplicate = face.cloneNode(true) as HTMLElement;
    duplicate.removeAttribute('id');
    for (const child of duplicate.querySelectorAll('[id]')) child.removeAttribute('id');
    host.replaceChildren(duplicate);
    trigger.setAttribute('data-lg-face-proxied', '');
  }

  function clearPointerWait() {
    clearTimeout(switchTimer);
    switchTimer = undefined;
    pendingRow = null;
  }
  function pointerMove(event: PointerEvent & { currentTarget: HTMLDivElement }) {
    onpointermove?.(event);
    if (!menu || !overlay.open || covered || event.pointerType === 'touch' || !panel) return;
    const point = { x: event.clientX, y: event.clientY }, previous = lastPoint;
    lastPoint = point;
    const target = event.target instanceof Element ? event.target : null;
    const row = target?.closest<HTMLElement>('[data-lg-menu-item]:not([aria-disabled=true])');
    if (!row || row.closest('[data-overlay-panel]') !== panel || row === active) {
      if (row === active) clearPointerWait();
      return;
    }
    if (row === pendingRow) return;
    const child = overlay.activeChild;
    const go = () => {
      clearPointerWait();
      if (!overlay.open) return;
      focusPointer = true;
      focusItem(row);
      const next = submenuOf(row);
      if (next?.presentation === 'side') {
        if (!next.open) { next.setTrigger(row); next.setOpen(true, 'none'); }
      } else if (child?.open) overlay.setChild();
    };
    clearPointerWait();
    if (child?.open && child.trigger !== row && child.panel && previous &&
        headingInto(previous, point, child.panel.getBoundingClientRect())) {
      pendingRow = row;
      switchTimer = setTimeout(go, 150);
    } else go();
  }
  function pointerLeave(event: PointerEvent & { currentTarget: HTMLDivElement }) {
    onpointerleave?.(event);
    clearPointerWait();
    if (overlay.activeChild?.open || !panel?.matches(':focus-within')) return;
    active?.removeAttribute('data-lg-menu-active');
    active = undefined;
    panel.focus({ preventScroll: true });
  }
  function cue(direction: -1 | 1) {
    content?.scrollBy({ top: direction * 140, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }
  $effect(() => {
    const current = panel;
    const owner = scene?.();
    if (!current || !owner) return;
    const result = owner.addSurface(current, { floating: true });
    handle = result;
    return () => {
      result.remove();
      if (handle === result) handle = undefined;
    };
  });

  $effect(() => {
    handle?.update({ appearance, material, tint, adaptive, radius, floating: true, shadowLift: menu || modal ? 1 : undefined, liftable: menu && !overlay.presentation, specular: false, overhang: modal ? 28 : arrow ? 14 : 0 });
  });

  $effect(() => {
    const owner = scene?.();
    const glass = handle;
    const source = overlay.trigger;
    if (!owner || !glass || !source || !arrow || replaceTrigger) return;
    let signature = '';
    const updateTip = () => {
      const a = source.getBoundingClientRect(), b = glass.element.getBoundingClientRect();
      if (calloutHeld.current || !b.width || !b.height || !glass.size.width) return;
      const sx = glass.size.width / b.width, sy = glass.size.height / b.height;
      const tip = tipRect(glass.size, radius, { x: (a.left - b.left) * sx, y: (a.top - b.top) * sy, width: a.width * sx, height: a.height * sy });
      const next = JSON.stringify([glass.size, glass.radii, tip]);
      if (next !== signature) {
        signature = next;
        glass.setShapes(calloutShapes(glass.size, glass.radii, tip), 'callout');
      }
    };
    // Observe position changes without a perpetual render loop.
    const observer = new ResizeObserver(updateTip);
    observer.observe(glass.element);
    observer.observe(source);
    const win = glass.element.ownerDocument.defaultView;
    win?.addEventListener('scroll', updateTip, true);
    win?.addEventListener('resize', updateTip);
    const watcher = new MutationObserver(updateTip);
    if (glass.element.parentElement) watcher.observe(glass.element.parentElement, { attributes: true, attributeFilter: ['style'] });
    let attempts = 8;
    const stop = owner.animate(() => {
      updateTip();
      return !signature && --attempts > 0;
    }, { movesLayout: false });
    return () => {
      observer.disconnect();
      watcher.disconnect();
      stop();
      win?.removeEventListener('scroll', updateTip, true);
      win?.removeEventListener('resize', updateTip);
      glass.setShapes([], 'callout');
    };
  });

  $effect(() => {
    if (!overlay.open || !panel || !shell) return;
    const node = panel;
    const doc = node.ownerDocument;
    const view = doc.defaultView;
    const previous = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
    const id = ++activation;
    const pop = pushOverlay(doc, overlay);
    z = overlay.presentation ? 74 : 70;
    untrack(() => { overlay.setPanel(node); });
    let currentFocus = overlay.focus;
    readyToOpen = true;
    const frame = async () => {
      if (id !== activation || !overlay.open) return;
      position();
      await tick(); // The fixed shell becomes visible after its placement is committed.
      if (id !== activation || !overlay.open) return;
      if (!autoFocus || currentFocus === 'none') return;
      if (!menu) (tabbables(node)[0] ?? node).focus({ preventScroll: true });
      else if (currentFocus === 'panel') node.focus({ preventScroll: true });
      else {
        const options = items(node);
        const item = currentFocus === 'last' ? options.at(-1)
          : currentFocus === 'selected' ? options.find((option) => option.getAttribute('aria-selected') === 'true') ?? options[0]
          : options[0];
        if (item) focusItem(item);
        else node.focus({ preventScroll: true });
      }
      currentFocus = 'none';
    };
    void tick().then(frame);
    // Resize and scrolling update real geometry without starting a second animation.
    const refresh = () => position();
    const resize = new ResizeObserver(refresh);
    let lastAnchor: DOMRect | undefined;
    const owner = scene?.();
    const follow = mode === 'popover' || Boolean(overlay.parent);
    const stopFollow = follow ? owner?.animate(() => {
      if (!owner.layoutChanged || !overlay.trigger) return false;
      const box = overlay.trigger.getBoundingClientRect();
      if (!lastAnchor || [box.x, box.y, box.width, box.height].some((value, i) =>
        value !== [lastAnchor!.x, lastAnchor!.y, lastAnchor!.width, lastAnchor!.height][i])) {
        lastAnchor = box;
        position();
      }
      return false;
    }, { movesLayout: false }) : undefined;
    const reScroll = (event: Event) => {
      if (event.target instanceof Node && node.contains(event.target)) return;
      position();
    };
    if (!modal) {
      resize.observe(node);
      if (content) resize.observe(content);
      const trigger = overlay.trigger;
      if (trigger) resize.observe(trigger);
      view?.addEventListener('scroll', reScroll, true);
      view?.addEventListener('resize', refresh);
    }
    const outside = (event: PointerEvent) => {
      if (topOverlay(doc) !== overlay || !overlay.dismissible || !(event.target instanceof Node)) return;
      if (!ownedOverlay(overlay, event.target)) {
        if (overlay.presentation && overlay.parent && !ownedOverlay(overlay.parent, event.target)) overlay.closeAll();
        else overlay.setOpen(false);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || !overlay.dismissible || topOverlay(doc) !== overlay) return;
      event.preventDefault();
      overlay.setOpen(false, 'trigger');
    };
    const trap = (event: FocusEvent) => {
      if (!modal || topOverlay(doc) !== overlay || !(event.target instanceof Node) || node.contains(event.target)) return;
      (tabbables(node)[0] ?? node).focus({ preventScroll: true });
    };
    const source = replaceTrigger ? overlay.trigger : null;
    if (source) source.setAttribute('data-lg-popover-source', '');
    doc.addEventListener('pointerdown', outside, true);
    doc.addEventListener('keydown', escape);
    doc.addEventListener('focusin', trap);
    return () => {
      ++activation;
      readyToOpen = false;
      pop();
      if (overlay.panel === node) overlay.setPanel(null);
      resize.disconnect();
      stopFollow?.();
      clearPointerWait();
      if (active) active.removeAttribute('data-lg-menu-active');
      view?.removeEventListener('scroll', reScroll, true);
      view?.removeEventListener('resize', refresh);
      doc.removeEventListener('pointerdown', outside, true);
      doc.removeEventListener('keydown', escape);
      doc.removeEventListener('focusin', trap);
      source?.removeAttribute('data-lg-popover-source');
      if ((modal || mode === 'popover') && node.contains(doc.activeElement))
        (overlay.trigger ?? previous)?.focus({ preventScroll: true });
    };
  });

  $effect(() => {
    if (overlay.open) shown = true;
  });

  $effect(() => {
    if (mode !== 'popover' || !overlay.open || !panel) return;
    // Only changes to explicit placement options are spring-driven. Resize,
    // scroll and an anchor moved by its parent follow without their own easing.
    const placementOptions = [side, align, offset, arrow, replaceTrigger, maxHeight, width];
    let cancelled = false;
    void tick().then(() => {
      if (!cancelled && placementOptions.length) untrack(() => position(true));
    });
    return () => { cancelled = true; };
  });
  $effect(() => {
    if (shown) return;
    stopPlacement?.();
    hasPopupPosition = false;
  });

  $effect(() => {
    const opening = overlay.open;
    const node = panel;
    const inner = content;
    const popupMask = mask;
    const owner = scene?.() ?? null;
    const surface = handle ?? null;
    const trigger = overlay.trigger;
    const proxy = faceProxy;
    const scrimNode = scrim ?? null;
    const mount = opening || shown;
    if (!node || !inner || !mount) return;
    if (owner && !surface) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    const done = () => {
      if (cancelled || overlay.open) return;
      shown = false;
      placed = false;
      alignedScroll = false;
      morph = undefined;
      submenuProgress = createSpring(0);
      popoverProgress = createSpring(0);
      calloutHeld.current = null;
      trigger?.removeAttribute('data-lg-face-proxied');
      trigger?.removeAttribute('data-lg-popover-source');
      trigger?.style.removeProperty('--_lg-source-opacity');
    };
    const kind = mode;
    const row = overlay.presentation === 'stack' ? trigger : null;
    if (row && owner?.controllers) row.setAttribute('data-lg-stack-source', '');
    // Position before the morph captures the seed. Do not subscribe this effect to DOM measurements.
    void tick().then(() => untrack(() => {
      if (cancelled) return;
      if (opening) position();
      if (kind === 'dialog') {
        stop = animateDialog({ node, inner, scrim: scrimNode, opening, placement, radius,
          scene: owner, surface, motion: dialogMotion, onClosed: done });
        return;
      }
      if (!trigger || !popupMask || !geometry.current) { if (!opening) done(); return; }
      let run = kind === 'menu' && !overlay.point && !overlay.presentation && !owner?.error ? runOf(trigger) : null;
      if (overlay.presentation) {
        const state = submenuProgress;
        const stack = stacked;
        const params = stack ? { dampingRatio: .86, response: opening ? .4 : .25 }
          : opening ? { dampingRatio: .75, response: .35 } : { dampingRatio: .8, response: .49 };
        const dismissing = !opening && overlay.dismissing;
        const instant = overlay.parent?.swapped || overlay.parent?.dismissing;
        if (!dismissing) springTo(state, Number(opening), params);
        const parent = stack ? overlay.parent?.panel ?? null : null;
        const labels = parent?.querySelector<HTMLElement>(':scope > [data-lg-menu-clip]') ?? null;
        if (surface && owner?.controllers && !owner.error && !prefersReducedMotion() && (dismissing || !instant)) {
          stop = animateSubmenu({ state, opening, stacked: stack, dismissing,
            geometry, scene: owner, surface, mask: popupMask, parent, labels, row: stack ? trigger : null, radius, onClosed: done });
        } else {
          let last = performance.now();
          const releaseParent = () => {
            if (parent) parent.style.scale = '';
            if (labels) labels.style.opacity = '';
          };
          if (dismissing && parent && labels && !prefersReducedMotion() && !owner?.error) {
            const start = last;
            const depth = Math.max(0, Math.min(1, state.value));
            const origin = node.style.transformOrigin;
            node.style.transformOrigin = '50% 30%';
            const draw = (t: number) => {
              const ease = cubicBezier([.22, .62, .34, 1], t);
              node.style.opacity = String(Math.min(1, depth * 4) * (1 - ease));
              node.style.transform = 'translateY(' + (-10 * ease) + 'px) scale(' + (1 - .16 * ease) + ')';
              labels.style.opacity = String((1 - depth * .5) * (1 - t));
              parent.style.scale = String(1 - depth * .03125 * (1 - t));
            };
            draw(0);
            const unsubscribe = runMotion(owner, (now) => {
              const t = Math.max(0, Math.min(1, (now - start) / DISMISS_MS));
              draw(t);
              if (t < 1) return true;
              springSet(state, 0);
              done();
              return false;
            });
            stop = () => { unsubscribe(); node.style.transform = ''; node.style.transformOrigin = origin; releaseParent(); };
            return;
          }
          springTo(state, Number(opening), params);
          const apply = () => {
            const at = geometry.current;
            if (!at) return;
            if (stack) {
              recede(parent, labels, state.value);
              const { box, alpha } = submenuFrame(state.value, at, true, radius);
              surface?.setShapes([menuBody(box, radius, 0, alpha)], 'stack');
              popupMask.style.clipPath = state.value >= 1 ? '' : `inset(0 ${box.x}px ${at.panel.height - box.height}px round ${radius}px)`;
              node.style.opacity = String(Math.min(1, Math.max(0, state.value * 4)));
            } else {
              node.style.scale = state.value === 1 ? '' : String(Math.max(.01, SEED + (1 - SEED) * state.value));
              node.style.opacity = state.value >= 1 ? '' : String(Math.min(1, Math.max(0, state.value * 2.2)));
              popupMask.style.opacity = String(Math.min(1, Math.max(0, (state.value - .45) / .45)));
            }
          };
          const finish = () => {
            releaseParent();
            if (!opening) done();
            else { node.style.scale = node.style.opacity = ''; popupMask.style.clipPath = ''; surface?.setShapes([], 'stack'); }
          };
          if (prefersReducedMotion() || instant || owner?.error) { springSet(state, Number(opening)); apply(); finish(); }
          else {
            apply();
            const unsubscribe = runMotion(owner, (now) => {
              const moving = stepSpring(state, Math.max(0, now - last) / 1000);
              last = Math.max(now, last);
              apply();
              if (!moving) finish();
              return moving;
            }, true);
            stop = () => { unsubscribe(); releaseParent(); };
          }
        }
        return;
      }
      if (kind === 'popover' && !(replaceTrigger && surface && owner && !owner.error)) {
        stop = animatePopover({ open: opening, panel: node, mask: popupMask, inner, trigger,
          geometry, surface, held: calloutHeld, radius, arrow, replace: replaceTrigger,
          scene: owner, spring: popoverProgress, onClosed: done });
        return;
      }
      if (opening && overlay.point !== pointOfMorph) morph = undefined;
      pointOfMorph = overlay.point;
      if (!owner || owner.error) run = null;
      const replace = kind === 'popover' ? replaceTrigger : !overlay.point && !(mode === 'listbox' && !alignItem);
      if (proxy && replace && !run && owner && !owner.error) paintFace(trigger, proxy);
      stop = animatePanelMorph({ state: morph ??= createMorph(), opening, geometry, trigger, mask: popupMask,
        inner, proxy: { current: proxy ?? null }, scene: owner, surface, radius, replace, run,
        kicked: replace, popupTint, onClosed: done });
    }));
    return () => { cancelled = true; stop?.(); row?.removeAttribute('data-lg-stack-source'); };
  });

  $effect(() => {
    if (!shown) {
      const trigger = overlay.trigger;
      if (trigger) {
        resetTrigger(trigger);
        trigger.removeAttribute('data-lg-face-proxied');
      }
    }
  });

  function keydown(event: KeyboardEvent & { currentTarget: HTMLDivElement }) {
    onkeydown?.(event);
    if (!overlay.open || !panel || event.defaultPrevented) return;
    if (menu) {
      const rows = items(panel);
      if (event.key === 'Tab') { overlay.closeAll(); return; }
      if (event.key === (getComputedStyle(panel).direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft') && overlay.presentation) {
        event.preventDefault(); overlay.setOpen(false, 'trigger'); return;
      }
      if (!rows.length || event.altKey || event.metaKey || event.ctrlKey) return;
      const index = rows.indexOf(panel.ownerDocument.activeElement as HTMLElement);
      let target: HTMLElement | undefined;
      const actions = rows[index]?.closest('[data-lg-menu-actions]');
      if (actions && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        const group = rows.filter((row) => actions.contains(row));
        const ahead = (event.key === 'ArrowRight') !== (getComputedStyle(panel).direction === 'rtl');
        target = group[(group.indexOf(rows[index]!) + (ahead ? 1 : -1) + group.length) % group.length];
      } else if (event.key === 'Home') target = rows[0];
      else if (event.key === 'End') target = rows.at(-1);
      else if (event.key === 'ArrowDown') target = rows[(index + 1) % rows.length];
      else if (event.key === 'ArrowUp') target = rows[index <= 0 ? rows.length - 1 : index - 1];
      else if (event.key.length === 1 && event.key !== ' ') {
        const now = performance.now();
        const next = event.key.toLowerCase();
        typed = now - typedAt > 600 ? next : typed + next;
        typedAt = now;
        const repeated = [...typed].every((letter) => letter === next);
        const filter = repeated ? next : typed;
        const sorted = repeated ? [...rows.slice(index + 1), ...rows.slice(0, index + 1)] : rows;
        target = sorted.find((row) => (row.dataset.label ?? row.querySelector('[data-lg-menu-label]')?.textContent ?? '').trim().toLowerCase().startsWith(filter));
      }
      if (target) {
        event.preventDefault();
        focusPointer = false;
        focusItem(target);
      }
    } else if (modal && event.key === 'Tab') {
      const all = tabbables(panel);
      if (!all.length) { event.preventDefault(); panel.focus(); return; }
      const current = panel.ownerDocument.activeElement as HTMLElement;
      const first = all[0], last = all.at(-1)!;
      if (event.shiftKey && (current === first || current === panel)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (current === last || current === panel)) { event.preventDefault(); first.focus(); }
    }
  }
</script>

{#if shown || overlay.open || mode === 'listbox'}
  <div
    bind:this={shell}
    use:portal={container ?? scene?.()?.root}
    data-lg-dialog-overlay={modal ? '' : undefined}
    data-placement={modal ? placement : undefined}
    data-contained={modal && contained ? '' : undefined}
    data-overlay-shell
    hidden={mode === 'listbox' && !shown && !overlay.open}
    style={modal ? `z-index:${z};pointer-events:${overlay.open ? 'auto' : 'none'};` : `position:fixed;z-index:${z};pointer-events:${overlay.open ? 'auto' : 'none'};left:${left}px;top:${top}px;visibility:${placed ? 'visible' : 'hidden'};`}
  >
    {#if modal}
      <div bind:this={scrim} data-lg-ignore="" data-lg-dialog-backdrop data-dim={backdrop ? '' : undefined} aria-hidden="true"></div>
    {/if}
    <div
      {...rest}
      bind:this={panel}
      id={rest.id ?? `${overlay.id}-popup`}
      role={modal ? overlay.dialogRole : mode === 'popover' ? 'dialog' : mode}
      aria-modal={modal ? 'true' : undefined}
      aria-labelledby={rest['aria-labelledby'] ?? (!rest['aria-label'] ? (menu ? overlay.trigger?.id : overlay.titleId) : undefined)}
      aria-describedby={rest['aria-describedby'] ?? (modal ? overlay.descriptionId : undefined)}
      tabindex="-1"
      aria-hidden={covered || !overlay.open ? 'true' : undefined}
      inert={!overlay.open || undefined}
      data-overlay-panel
      data-lg-dialog-popup={modal ? '' : undefined}
      data-lg-action-sheet={sheet ? '' : undefined}
      data-lg-popover={mode === 'popover' ? '' : undefined}
      data-lg-menu-popup={menu ? '' : undefined}
      data-lg-menu-covered={covered ? '' : undefined}
      data-lg-select-popup={mode === 'listbox' ? '' : undefined}
      data-align-trigger={mode === 'listbox' ? String(alignItem) : undefined}
      data-lg-pointer={focusPointer ? '' : undefined}
      data-side={actualSide}
      style={border + (modal ? '--lg-dialog-width:' + (width ?? 300) + 'px;' : stacked && actualWidth ? 'width:' + actualWidth + 'px;' : width !== undefined ? 'width:' + width + 'px;' : '') + (style ?? '')}
      onkeydown={keydown}
      onpointerdown={onpointerdown}
      onpointermove={pointerMove}
      onpointerleave={pointerLeave}
    >
      {#if (menu && !overlay.presentation && !overlay.point && !(mode === 'listbox' && !alignItem)) || (mode === 'popover' && replaceTrigger)}
        <div bind:this={faceProxy} data-lg-menu-face-proxy data-lg-ignore="" aria-hidden="true"></div>
      {/if}
      {#if menu}
        <div bind:this={mask} data-lg-menu-clip data-lg-ignore="" inert={covered}>
          {#if scrollTop}
            <button type="button" class="cue" data-lg-scroll-cue="up" tabindex="-1" aria-label="Scroll menu up" onclick={() => cue(-1)}>
              <svg viewBox="0 0 16 16"><path d="M4.5 9.75 8 6.25l3.5 3.5" /></svg>
            </button>
          {/if}
          <div data-lg-menu-content bind:this={content} onscroll={scrollState}
            data-scroll-top={scrollTop ? '' : undefined} data-scroll-bottom={scrollBottom ? '' : undefined}
            style={`max-height:${actualHeight || maxHeight}px`}>
            {#if stacked}
              <button type="button" class="back" role="menuitem" tabindex="-1" data-lg-menu-item data-lg-menu-back onclick={() => overlay.setOpen(false, 'trigger')}>
                {overlay.trigger?.querySelector('[data-lg-menu-label]')?.textContent ?? 'Back'}
                <svg data-lg-menu-chevron="" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9L12 16L19 9" /></svg>
              </button>
              <div data-lg-menu-separator role="separator"></div>
            {/if}
            {@render children?.()}
          </div>
          {#if scrollBottom}
            <button type="button" class="cue" data-lg-scroll-cue="down" tabindex="-1" aria-label="Scroll menu down" onclick={() => cue(1)}>
              <svg viewBox="0 0 16 16"><path d="M4.5 6.25 8 9.75l3.5-3.5" /></svg>
            </button>
          {/if}
        </div>
      {:else if modal}
        <div bind:this={content} data-lg-dialog-content data-lg-ignore="">{@render children?.()}</div>
      {:else}
        <div bind:this={mask} data-lg-popover-clip>
          <div data-lg-popover-scroll style={`max-height:${actualHeight || maxHeight}px`}>
            <div data-lg-popover-content bind:this={content}>{@render children?.()}</div>
          </div>
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  [data-overlay-panel] { isolation: isolate; position: relative; transform-origin: top center; }
  [data-overlay-panel][data-side='top'] { transform-origin: bottom center; }
  [data-overlay-panel][data-side='left'] { transform-origin: right center; }
  [data-overlay-panel][data-side='right'] { transform-origin: left center; }
  [data-overlay-panel]:not(:global([data-lg-surface])) { background: rgb(42 46 57 / .91); }
  [data-overlay-panel]:global([data-lg-popover]) > :global([data-lg-popover-clip]) { position: relative; z-index: 1; }
  .cue { padding: 0; width: 100%; border: 0; background: transparent; color: inherit; }
  .back { display: flex; justify-content: space-between; text-align: start; background: none; color: inherit; border: none; font: inherit; cursor: pointer; width: 100%; }
  .back:focus-visible { outline: 2px solid Highlight; outline-offset: -2px; }
</style>
