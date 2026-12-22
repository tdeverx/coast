<script lang="ts" module>
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import type { GlassLook } from './field-types';
  import type { SurfaceOptions } from '../vendor';
  export type GlassToolbarProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> & GlassLook & {
    radius?: SurfaceOptions['radius']; floating?: boolean; orientation?: 'horizontal' | 'vertical'; children: Snippet;
  };
</script>

<script lang="ts">
  import { setContext, untrack } from 'svelte';
  import { createHighlightMachine, highlightShapes, createPressMachine, pressShapes, shape, type Radii, type Rect, type Shape, type RadiusSpec } from '../vendor';
  import { useSurface, installShapes, localRect } from './surface-motion.svelte';
  import { computedRadii } from '../vendor/scene/surface';
  import { toolbarMovesTools } from './toolbar-context';
  import { forecast, lookAhead, type Ahead } from '../vendor/scene/ios/forecast';
  import type { PressFrame } from '../vendor';
  import { toolRuns } from './tool-run';

  let { appearance, material, specular, tint, adaptive, class: className, radius = 'capsule',
    floating, orientation = 'horizontal', children, onkeydown, onpointerdown,
    onpointerover, onpointerleave, onfocusin, onfocusout, ...attrs }: GlassToolbarProps = $props();
  setContext(toolbarMovesTools, true);
  let host = $state<HTMLDivElement>();
  const work = useSurface(() => host, () => ({ appearance, material, specular, tint, adaptive, radius, floating, overhang: 33 }));
  const items = (bar: HTMLElement) => [...bar.querySelectorAll<HTMLButtonElement>('[data-lg-toolbar-item]')]
    .filter((item) => item.closest('[data-lg-toolbar]') === bar && !item.disabled && item.getAttribute('aria-disabled') !== 'true');
  const targetOf = (event: Event) => host && event.target instanceof Element ?
    items(host).find((item) => item.contains(event.target as Node)) : undefined;
  function toolbarRadii(radius: RadiusSpec, rect: Rect): Radii {
    const half = Math.min(rect.width, rect.height) / 2;
    if (radius === 'capsule') return [half, half, half, half];
    if (typeof radius === 'number') {
      const r = Math.min(radius, half);
      return [r, r, r, r];
    }
    return [Math.min(radius[0], half), Math.min(radius[1], half), Math.min(radius[2], half), Math.min(radius[3], half)];
  }
  type Piece = { rect: Rect; tools: HTMLElement[] };
  function pieces(bar: HTMLElement): Piece[] {
    const parts = [...bar.querySelectorAll<HTMLElement>('[data-lg-toolbar-item],[data-lg-toolbar-separator],[data-lg-toolbar-spacer]')]
      .filter((part) => part.closest('[data-lg-toolbar]') === bar && !part.closest('[data-lg-menu-popup]'));
    const { offsetWidth: width, offsetHeight: height } = bar;
    if (!parts.some((part) => part.hasAttribute('data-lg-toolbar-spacer'))) {
      const all = [...bar.children].filter((child): child is HTMLElement =>
        child instanceof HTMLElement && !child.matches('[data-lg-canvas],[data-lg-ignore]'));
      return [{ rect: { x: 0, y: 0, width, height }, tools: all }];
    }
    const vertical = orientation === 'vertical';
    const css = getComputedStyle(bar);
    const start = parseFloat(vertical ? css.paddingTop : css.paddingLeft) || 0;
    const end = parseFloat(vertical ? css.paddingBottom : css.paddingRight) || 0;
    const runs: Piece[] = [];
    let tools: HTMLElement[] = [];
    function flush() {
      if (!tools.length) return;
      const boxes = tools.map((node) => localRect(node, bar));
      const from = Math.min(...boxes.map((box) => vertical ? box.y : box.x)) - start;
      const to = Math.max(...boxes.map((box) => vertical ? box.y + box.height : box.x + box.width)) + end;
      runs.push({rect: vertical ? {x: 0, y: from, width, height: to - from} : {x: from, y: 0, width: to - from, height}, tools});
      tools = [];
    }
    for (const part of parts) {
      if (part.hasAttribute('data-lg-toolbar-spacer')) flush();
      else tools.push(part);
    }
    flush();
    return runs;
  }
  let hovered: HTMLElement | undefined;
  let focused: HTMLElement | undefined;
  let press = (_event: PointerEvent) => {};
  $effect(() => {
    const scene = work.scene();
    const surface = work.handle();
    const element = host;
    if (!scene || !surface || !element) return;
    const bar = element;
    const highlight = createHighlightMachine({ reducedMotion: () => scene.reducedMotion });
    const machine = createPressMachine({ pullLimit: 12, reducedMotion: () => scene.reducedMotion });
    let active: { runs: Piece[]; selected: Piece; original: Map<HTMLElement, string>; places: Map<HTMLElement, Rect>;
      body?: Rect; ahead?: Ahead<PressFrame> } | undefined;
    const away = new Set<HTMLElement>();
    let releasePointer: (() => void) | undefined;
    function restore() {
      for (const [tool, value] of active?.original ?? []) {
        scene?.glide(tool, null);
        tool.style.transform = value;
      }
      active = undefined;
    }
    const stop = scene.animate(installShapes(surface, 'toolbar', (_now, dt) => {
      const runs = active?.runs ?? pieces(bar);
      const frame = active && machine.advance(dt);
      const resting = !frame || (!machine.pressed && !frame.moving && frame.scale === 1 && frame.light === 0);
      if (active && frame && !resting) {
        active.body = frame.body;
        const ahead = scene.controllers && frame.moving
          ? lookAhead(machine.revision, () => forecast(machine, (t) => machine.advance(t))) : undefined;
        active.ahead = ahead;
        const source = active.selected.rect;
        const sx = frame.body.width / Math.max(1, source.width);
        const sy = frame.body.height / Math.max(1, source.height);
        for (const [tool, place] of active.places) {
          const x = frame.body.x + (place.x + place.width / 2 - source.x) * (sx - 1);
          const y = frame.body.y + (place.y + place.height / 2 - source.y) * (sy - 1);
          const follow = ahead?.plan(({ body }) => {
            const scaleX = body.width / Math.max(1, source.width);
            const scaleY = body.height / Math.max(1, source.height);
            const tx = body.x + (place.x + place.width / 2 - source.x) * (scaleX - 1);
            const ty = body.y + (place.y + place.height / 2 - source.y) * (scaleY - 1);
            return { transform: `translate3d(${tx}px,${ty}px,0) scale(${scaleX},${scaleY})` };
          });
          scene.glide(tool, { transform: `translate3d(${x}px,${y}px,0) scale(${sx},${sy})` }, follow);
        }
      } else if (active) restore();
      const shapes: Shape[] = runs.filter((piece) => !piece.tools.some((tool) => away.has(tool))).flatMap((piece) => {
        const radii = toolbarRadii(radius, piece.rect);
        if (frame && piece === active?.selected && !resting) {
          return pressShapes(frame, radii).map((item) => ({
            ...item, rect: { ...item.rect, x: item.rect.x + piece.rect.x, y: item.rect.y + piece.rect.y },
          }));
        }
        return [shape('body', piece.rect, radii)];
      });
      const candidate = hovered ?? focused;
      const target = candidate && !candidate.closest('[data-lg-absorbed]') ? candidate : undefined;
      highlight.target(target?.isConnected ? localRect(target, bar) : null, target);
      const own = target && computedRadii(getComputedStyle(target), target.offsetWidth, target.offsetHeight);
      const hover = highlight.advance(dt);
      shapes.push(...highlightShapes(hover, own && own.some((r) => r > 0) ? own : 'capsule', null,
        { size: surface.size, radii: surface.radii }));
      return { shapes, moving: hover.moving || (!!frame && frame.moving) };
    }), { movesLayout: false });
    toolRuns.set(bar, (tool) => {
      const runs = active?.runs ?? pieces(bar);
      const has = (piece: Piece) => piece.tools.some((part) => part.contains(tool));
      const piece = runs.find(has);
      if (!piece) return null;
      const { rect, tools } = piece;
      const places = tools.map((part) => {
        const box = active?.places.get(part) ?? localRect(part, bar);
        return { ...box, x: box.x - rect.x, y: box.y - rect.y };
      });
      return {
        bar, rect, tools, places,
        body: () => active && has(active.selected) ? active.body : undefined,
        ahead: () => active && has(active.selected) ? active.ahead : undefined,
        give(gone) {
          for (const part of tools) {
            part.toggleAttribute('data-lg-absorbed', gone);
            if (gone) away.add(part); else away.delete(part);
          }
          bar.toggleAttribute('data-lg-hidden', runs.every((run) => run.tools.some((part) => away.has(part))));
          scene.requestFrame();
        },
      };
    });
    press = (event) => {
      const item = targetOf(event);
      const win = bar.ownerDocument.defaultView;
      if (!item || !win || event.defaultPrevented || event.button !== 0 || !event.isPrimary || releasePointer) return;
      const runs = active?.runs.some((piece) => piece.tools.some((tool) => tool.contains(item))) ? active.runs : pieces(bar);
      const selected = runs.find((piece) => piece.tools.some((tool) => tool.contains(item)));
      if (!selected) return;
      if (active?.selected !== selected) {
        restore();
        const original = new Map<HTMLElement, string>();
        const places = new Map<HTMLElement, Rect>();
        for (const tool of selected.tools) if (!tool.style.transform) {
          original.set(tool, tool.style.transform);
          places.set(tool, localRect(tool, bar));
        }
        active = { runs, selected, original, places };
      }
      const bounds = bar.getBoundingClientRect();
      const toPoint = (input: PointerEvent) => ({
        x: (input.clientX - bounds.left) * bar.offsetWidth / Math.max(1, bounds.width) - selected.rect.x,
        y: (input.clientY - bounds.top) * bar.offsetHeight / Math.max(1, bounds.height) - selected.rect.y,
      });
      const refresh = (input: PointerEvent) => {
        if (input.pointerId !== event.pointerId) return;
        machine.move(toPoint(input));
        scene.requestFrame();
      };
      const end = (input: PointerEvent) => { if (input.pointerId === event.pointerId) releasePointer?.(); };
      const canceled = () => releasePointer?.();
      releasePointer = () => {
        win.removeEventListener('pointermove', refresh, true);
        win.removeEventListener('pointerup', end, true);
        win.removeEventListener('pointercancel', end, true);
        win.removeEventListener('blur', canceled);
        releasePointer = undefined;
        machine.release();
        scene.requestFrame();
      };
      win.addEventListener('pointermove', refresh, true);
      win.addEventListener('pointerup', end, true);
      win.addEventListener('pointercancel', end, true);
      win.addEventListener('blur', canceled);
      machine.size(selected.rect.width, selected.rect.height);
      machine.press(toPoint(event));
      scene.requestFrame();
    };
    const observer = new ResizeObserver(() => scene.requestFrame());
    const observe = () => {
      observer.disconnect();
      observer.observe(bar);
      if (bar.querySelector('[data-lg-toolbar-spacer]'))
        for (const part of bar.querySelectorAll('[data-lg-toolbar-item],[data-lg-toolbar-separator],[data-lg-toolbar-spacer]'))
          if (part.closest('[data-lg-toolbar]') === bar) observer.observe(part);
      scene.requestFrame();
    };
    observe();
    const changed = new MutationObserver(observe);
    changed.observe(bar, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['data-lg-toolbar','data-lg-toolbar-item','data-lg-toolbar-separator','data-lg-toolbar-spacer','data-lg-menu-popup'] });
    return () => {
      changed.disconnect();
      observer.disconnect();
      toolRuns.delete(bar);
      for (const part of away) part.removeAttribute('data-lg-absorbed');
      bar.removeAttribute('data-lg-hidden');
      releasePointer?.(); restore(); stop(); surface.setShapes([], 'toolbar');
    };
  });
  $effect(() => { void radius; void orientation; untrack(() => work.scene()?.requestFrame()); });

  function key(event: KeyboardEvent) {
    onkeydown?.(event as KeyboardEvent & { currentTarget: HTMLDivElement });
    if (!host || event.defaultPrevented) return;
    const list = items(host);
    const index = list.findIndex((item) => item === host?.ownerDocument.activeElement);
    if (index < 0) return;
    const vertical = orientation === 'vertical';
    const rtl = !vertical && getComputedStyle(host).direction === 'rtl';
    const next = event.key === (vertical ? 'ArrowDown' : 'ArrowRight') ? index + (rtl ? -1 : 1)
      : event.key === (vertical ? 'ArrowUp' : 'ArrowLeft') ? index + (rtl ? 1 : -1)
      : event.key === 'Home' ? 0 : event.key === 'End' ? list.length - 1 : null;
    if (next === null) return;
    event.preventDefault();
    list[(next + list.length) % list.length]?.focus();
  }
</script>

<div {...attrs} bind:this={host} class={className} role="toolbar" aria-orientation={orientation}
  data-lg-toolbar data-orientation={orientation} onkeydown={key}
  onpointerdown={(event) => { onpointerdown?.(event); press(event); }}
  onpointerover={(event) => { onpointerover?.(event); if (event.pointerType !== 'touch') { hovered = targetOf(event); work.scene()?.requestFrame(); } }}
  onpointerleave={(event) => { onpointerleave?.(event); hovered = undefined; work.scene()?.requestFrame(); }}
  onfocusin={(event) => { onfocusin?.(event); const item = targetOf(event); focused = item?.matches(':focus-visible') ? item : undefined; work.scene()?.requestFrame(); }}
  onfocusout={(event) => { onfocusout?.(event); focused = undefined; work.scene()?.requestFrame(); }}>
  {@render children()}
</div>
<style>
  [data-lg-toolbar]:not([data-lg-surface]) { display: inline-flex; gap: 4px; padding: 3px; border-radius: 999px; background: rgb(44 44 46 / .82); }
  [data-lg-toolbar]:not([data-lg-surface])[data-orientation="vertical"] { flex-direction: column; }
</style>
