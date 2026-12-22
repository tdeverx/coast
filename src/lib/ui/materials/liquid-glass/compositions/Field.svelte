<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { createSpring, springSet, springTo, stepSpring, shape, resolveRadii } from '../vendor';
  import { fitSearchRing } from './search-ring';
  import { installShapes, useSurface } from './surface-motion.svelte';
  import type { GlassSearchFieldProps, GlassComposerProps } from './field-types';
  import Symbol from './Symbol.svelte';
  import { actionPress } from './action-press';

  type Props = GlassSearchFieldProps & Partial<Pick<GlassComposerProps, 'onSend' | 'sendLabel'>>;
  let {
    label, placeholder, value, defaultValue = '', onValueChange, disabled, inputRef = $bindable(),
    onSend, sendLabel = 'Send', expandable = false, focusRing = false, class: className,
    appearance, material, specular, tint, adaptive,
  }: Props = $props();
  let local = $state(untrack(() => defaultValue));
  let expanded = $state(false);
  let host = $state<HTMLDivElement>();
  let ring = $state<SVGSVGElement>();
  let toggle = $state<HTMLButtonElement>();
  const text = $derived(value ?? local);
  const open = $derived(!expandable || expanded || !!text);
  const work = useSurface(() => host, () => ({ appearance, material, specular, tint, adaptive, radius: 'capsule' }));
  const change = (next: string) => {
    if (value === undefined) local = next;
    onValueChange?.(next);
  };
  function close() {
    change('');
    expanded = false;
    toggle?.focus();
  }
  function clear() {
    change('');
    inputRef?.focus();
  }
  function send() {
    if (!disabled && text.trim() && onSend) {
      onSend(text.trim());
      clear();
    }
  }
  $effect(() => {
    const scene = work.scene();
    const surface = work.handle();
    if (!scene || !surface || onSend || (!expandable && !focusRing)) return;
    const spring = createSpring(Number(untrack(() => open)));
    const animate = installShapes(surface, 'search', (_now, dt) => {
      const target = Number(open);
      if (scene.reducedMotion) springSet(spring, target);
      else if (spring.target !== target) springTo(spring, target, { dampingRatio: .82, response: .32 });
      const moving = stepSpring(spring, dt);
      const width = surface.size.width || surface.element.offsetWidth;
      const height = surface.size.height || surface.element.offsetHeight;
      const rect = { x: 0, y: 0, width: height + (width - height) * Math.max(0, spring.value), height };
      if (ring) fitSearchRing(ring, rect.width, height);
      return { moving, shapes: open && !moving ? [] : [shape('body', rect, resolveRadii('capsule', rect))] };
    });
    const stop = scene.animate(animate, { movesLayout: false });
    return () => { stop(); surface.setShapes([], 'search'); };
  });
  $effect(() => { void open; void ring; work.scene()?.requestFrame(); });

  const search = 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6';
</script>

<div bind:this={host} class={className} data-coast-field
  data-lg-expand={expandable ? String(open) : undefined} data-lg-field={onSend ? 'composer' : 'search'}>
  {#if focusRing && !onSend}
    <svg bind:this={ring} data-lg-search-ring aria-hidden="true" width="0" height="0" fill="none">
      <path stroke-width="8" opacity=".32" /><path stroke-width="4.4" /><path stroke-width="3" />
    </svg>
  {/if}
  {#if expandable}
    <button use:actionPress={work.scene} type="button" bind:this={toggle} {disabled}
      aria-label={open ? 'Close search' : label} aria-expanded={open}
      onclick={async () => {
        if (open) close();
        else { expanded = true; await tick(); inputRef?.focus(); }
      }}><Symbol path={search} /></button>
  {:else if !onSend}
    <Symbol path={search} />
  {/if}
  <input bind:this={inputRef}
    value={text} {disabled} type={onSend ? 'text' : 'search'}
    tabindex={open ? undefined : -1} aria-hidden={!open || undefined}
    enterkeyhint={onSend ? 'send' : 'search'} aria-label={label} placeholder={placeholder ?? label}
    oninput={(event) => change(event.currentTarget.value)}
    onkeydown={(event) => {
      if (event.isComposing) return;
      if (onSend && event.key === 'Enter') { event.preventDefault(); send(); }
      if (!onSend && (text || expandable) && event.key === 'Escape') {
        event.preventDefault();
        if (text) clear(); else close();
      }
    }} />
  {#if onSend}
    <button use:actionPress={work.scene} type="button" data-lg-send aria-label={sendLabel} disabled={disabled || !text.trim()} onclick={send}>
      <Symbol path="M12 20V4m-7 7 7-7 7 7" />
    </button>
  {:else if text}
    <button use:actionPress={work.scene} type="button" aria-label="Clear search" {disabled} onclick={clear}>
      <Symbol path="M6 6l12 12M6 18 18 6" />
    </button>
  {/if}
</div>

<style>
  [data-coast-field]:not([data-lg-surface]) { display: flex; align-items: center; gap: 8px; min-height: 46px; padding: 5px 6px 5px 16px; border-radius: 999px; background: rgb(44 44 46 / .82); }
  [data-coast-field]:not([data-lg-surface]) input { min-width: 0; flex: 1; background: transparent; border: none; color: inherit; font: inherit; }
  [data-coast-field]:not([data-lg-surface])[data-lg-expand="false"] { clip-path: circle(23px at 23px 50%); }
</style>
