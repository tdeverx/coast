<script lang="ts">
  import { onDestroy, tick, type Snippet } from 'svelte';
  import { requireOverlay, type DivProps } from './state';
  type NativeProps = Omit<DivProps, 'children'>;
  let { children, ignore, disabled = false, render, oncontextmenu, onkeydown, onpointerdown, onpointermove,
    onpointerup, onpointercancel, ...rest }: DivProps & {
      ignore?: string; disabled?: boolean; render?: Snippet<[NativeProps, Snippet]>;
    } = $props();
  const overlay = requireOverlay();
  let marker: HTMLSpanElement;
  let held: { x: number; y: number; id: number; start: number; timer: number } | undefined;
  const id = $derived(rest.id ?? `${overlay.id}-trigger`);
  function clear() { if (held) window.clearTimeout(held.timer); held = undefined; }
  function accepts(event: Event, region: HTMLElement) {
    const target = event.target instanceof Element ? event.target : null;
    return !disabled && !event.defaultPrevented && !!target && region.contains(target) &&
      !(ignore && target.closest(ignore)?.closest('[data-lg-context-trigger]') === region);
  }
  $effect(() => {
    const trigger = id;
    let live = true;
    void tick().then(() => {
      if (!live || !marker) return;
      const root = marker.getRootNode();
      if (root instanceof Document || root instanceof ShadowRoot) overlay.setTrigger(root.getElementById(trigger));
    });
    return () => { live = false; overlay.setTrigger(null); };
  });
  onDestroy(clear);
  const native: NativeProps = $derived({
    ...rest, id, role: rest.role ?? 'region', tabindex: rest.tabindex ?? (disabled ? undefined : 0),
    'aria-haspopup': disabled ? undefined : 'menu', 'aria-controls': overlay.open ? `${overlay.id}-popup` : undefined,
    'data-lg-context-trigger': '', 'data-lg-menu-open': overlay.open ? '' : undefined,
    oncontextmenu(event) {
      oncontextmenu?.(event);
      if (!accepts(event, event.currentTarget)) return;
      event.preventDefault(); clear();
      overlay.setOpen(true, 'panel', { x: event.clientX, y: event.clientY });
    },
    onkeydown(event) {
      onkeydown?.(event);
      if (disabled || event.defaultPrevented || !(event.key === 'ContextMenu' || event.shiftKey && event.key === 'F10')) return;
      event.preventDefault();
      const box = (event.target instanceof Element ? event.target : event.currentTarget).getBoundingClientRect();
      overlay.setOpen(true, 'first', { x: box.left + Math.min(16, box.width / 2), y: box.top + Math.min(16, box.height / 2) });
    },
    onpointerdown(event) {
      onpointerdown?.(event);
      if (event.pointerType !== 'touch' || !accepts(event, event.currentTarget)) return;
      clear();
      const { clientX: x, clientY: y, pointerId: pointer } = event;
      held = { x, y, id: pointer, start: performance.now(), timer: window.setTimeout(() => {
        held = undefined;
        overlay.setOpen(true, 'panel', { x, y });
      }, 725) };
    },
    onpointermove(event) {
      onpointermove?.(event);
      if (!held || event.pointerId !== held.id) return;
      const slop = performance.now() - held.start >= 150 ? 20 : 10;
      if (Math.max(Math.abs(event.clientX - held.x), Math.abs(event.clientY - held.y)) > slop) clear();
    },
    onpointerup(event) {
      onpointerup?.(event);
      const tracked = held;
      if (!tracked || event.pointerId !== tracked.id) return;
      clear();
      if (performance.now() - tracked.start >= 400) overlay.setOpen(true, 'panel', { x: tracked.x, y: tracked.y });
    },
    onpointercancel(event) { onpointercancel?.(event); clear(); },
  });
</script>

{#snippet face()}{@render children?.()}{/snippet}
<span bind:this={marker} hidden></span>
{#if render}
  {@render render(native, face)}
{:else}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (context regions support Shift+F10) -->
  <div {...native}>{@render face()}</div>
{/if}
