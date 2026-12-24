<!--
  Where something is, on one line from its start to its end. Press or drag along it to go somewhere else.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { clock } from './note';

  let { label, at, length, onseek, moving = $bindable() }: {
    /** What it is the time of, for a screen reader. */
    label: string;
    /** Where it is, in seconds. */
    at: number;
    /** How long it is, in seconds. */
    length: number;
    /** Hears where to go, once it is let go. */
    onseek: (seconds: number) => void;
    /** Where it is being dragged to, in seconds, to say it somewhere. Nothing while nobody drags. */
    moving?: number;
  } = $props();
  const now = $derived(Math.min(length, Math.max(0, moving ?? at)));

  const done: Attachment<HTMLElement> = (node) => { node.style.setProperty('--done', String(length ? now / length : 0)); };
  const drag: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop;
    const read = (event: PointerEvent) => { const box = node.getBoundingClientRect(); return Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)) * length; };
    // What holds it may stretch along with a hand. This one goes along the line instead.
    node.addEventListener('pointerdown', (event) => { if (event.button) return; event.stopPropagation(); node.setPointerCapture(event.pointerId); moving = read(event); }, { signal });
    node.addEventListener('pointermove', (event) => { if (moving !== undefined && node.hasPointerCapture(event.pointerId)) moving = read(event); }, { signal });
    node.addEventListener('pointerup', () => { if (moving !== undefined) onseek(moving); moving = undefined; }, { signal });
    node.addEventListener('pointercancel', () => { moving = undefined; }, { signal });
    return () => stop.abort();
  };
  const steps: Record<string, number> = { ArrowLeft: -10, ArrowDown: -10, ArrowRight: 10, ArrowUp: 10, PageDown: -60, PageUp: 60, Home: -Infinity, End: Infinity };
  function key(event: KeyboardEvent) {
    const by = steps[event.key];
    if (by === undefined) return;
    event.preventDefault();
    onseek(Math.min(length, Math.max(0, at + by)));
  }
</script>

<div class="scrubber" role="slider" tabindex="0" aria-label={label} aria-valuemin={0} aria-valuemax={Math.round(length)} aria-valuenow={Math.round(now)} aria-valuetext={`${clock(now)} of ${clock(length)}`} onkeydown={key} {@attach drag} {@attach done}><i></i></div>

<style>
  /* The line is thin, what you press is not. */
  .scrubber { --done: 0; position: relative; display: grid; align-items: center; height: var(--space-gap); border-radius: var(--radius-round); touch-action: none; cursor: pointer; pointer-events: auto; }
  .scrubber::before { content: ''; grid-area: 1 / 1; height: var(--space-tight); border-radius: var(--radius-round); background: color-mix(in srgb, currentColor var(--opacity-shimmer), transparent); }
  i { grid-area: 1 / 1; height: var(--space-tight); width: calc(100% * var(--done)); min-width: var(--space-tight); border-radius: var(--radius-round); background: currentColor; }
</style>
