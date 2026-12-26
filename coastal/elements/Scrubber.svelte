<!--
  Where something is, on one line from its start to its end. Press or drag along it to go somewhere else.
  With chapters the line is cut where each begins.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import { resized } from '../materials/resized';
  import { hops, place, type Chapter, type Playing } from './playing';

  let { label, kind = 'film', at, length, onseek, chapters = [], disabled = false, tall = false, moving = $bindable(), pointing = $bindable() }: {
    /** What it is the time of, for a screen reader. */
    label: string;
    /** What it is a line of. For a book it counts in pages, and the keys go one at a time. */
    kind?: Playing['kind'];
    /** Where it is, in seconds. */
    at: number;
    /** How long it is, in seconds. */
    length: number;
    /** Hears where to go, once it is let go. */
    onseek: (seconds: number) => void;
    /** The line is cut where each of them begins. */
    chapters?: Chapter[];
    /** It still says where it is, and cannot be moved, like when someone else has the controls. */
    disabled?: boolean;
    /** All of what it stands in goes along the line, not only the line itself: the nearest thing around it that is `position: relative`. */
    tall?: boolean;
    /** Where it is being dragged to, in seconds, to say it somewhere. Nothing while nobody drags. */
    moving?: number;
    /** What a mouse points at, in seconds, to say what is there. Nothing while none does. */
    pointing?: number;
  } = $props();
  const now = $derived(Math.min(length, Math.max(0, moving ?? at)));

  // The line answers as an icon does, by how much of its ink there is. Held, it stays as clear as pointed at: someone is looking at where it goes.
  const answer = useAnswer(() => !disabled, () => false);

  /** From where to where each part goes. Without chapters it is one. */
  const parts = $derived.by(() => {
    // Each start once and in order: some files carry two chapters at the same moment, and a part is told apart by where it starts.
    // Where the parts would be thinner than the cuts between them, it stays one line. by hand: about as many as an album or a long film has
    if (chapters.length > 40) return [{ from: 0, to: length }];
    const cuts = [0, ...[...new Set(chapters.map(({ at }) => at).filter((at) => at > 0 && at < length))].sort((one, other) => one - other), length];
    return cuts.slice(1).map((to, i) => ({ from: cuts[i]!, to }));
  });
  const done = ({ from, to }: { from: number; to: number }): Attachment<HTMLElement> => (node) => {
    node.style.setProperty('--long', String(length ? (to - from) / length : 1));
    node.style.setProperty('--done', String(to > from ? Math.min(1, Math.max(0, (now - from) / (to - from))) : 0));
  };
  const drag: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop;
    let across = 0;
    const under = () => { const box = node.getBoundingClientRect(); return Math.min(1, Math.max(0, (across - box.left) / box.width)) * length; }, read = (event: PointerEvent) => { across = event.clientX; return under(); };
    // It can get longer or shorter under a mouse that lies still, which then points at something else.
    const off = resized(() => { if (pointing !== undefined && moving === undefined) pointing = under(); }, node);
    // What holds it may stretch along with a hand. This one goes along the line instead.
    node.addEventListener('pointerdown', (event) => { if (event.button || disabled) return; event.stopPropagation(); node.setPointerCapture(event.pointerId); moving = read(event); }, { signal });
    node.addEventListener('pointermove', (event) => { if (event.pointerType !== 'touch') pointing = read(event); if (moving !== undefined && node.hasPointerCapture(event.pointerId)) moving = read(event); }, { signal });
    node.addEventListener('pointerup', () => { if (moving !== undefined) onseek(moving); moving = undefined; }, { signal });
    node.addEventListener('pointerleave', () => { pointing = undefined; }, { signal });
    node.addEventListener('pointercancel', () => { moving = undefined; }, { signal });
    return () => { stop.abort(); off(); pointing = undefined; };
  };
  const hop = $derived(kind === 'book' ? 1 : hops.back);
  const steps: Record<string, number> = $derived({ ArrowLeft: -hop, ArrowDown: -hop, ArrowRight: hop, ArrowUp: hop, PageDown: -hops.page, PageUp: hops.page, Home: -Infinity, End: Infinity });
  function key(event: KeyboardEvent) {
    const by = steps[event.key];
    if (by === undefined || disabled) return;
    event.preventDefault();
    onseek(Math.min(length, Math.max(0, at + by)));
  }
</script>

<div class="scrubber" class:tall role="slider" tabindex="0" aria-label={label} aria-disabled={disabled || undefined} aria-valuemin={0} aria-valuemax={Math.round(length)} aria-valuenow={Math.round(now)} aria-valuetext={kind === 'book' ? `${place(kind, now)} of ${length}` : `${place(kind, now)} of ${place(kind, length)}`} onkeydown={key} data-ink={inkOf(Math.min(1, answer.steps), disabled)} {@attach drag} {@attach answer.watch}>{#each parts as part (part.from)}<span class="part" {@attach done(part)}><i></i></span>{/each}</div>

<style>
  /* The line is thin, what you press is not. */
  .scrubber { display: flex; align-items: center; gap: var(--space-tight); height: var(--space-gap); border-radius: var(--radius-round); touch-action: none; cursor: pointer; pointer-events: auto; }
  .tall::before { content: ''; position: absolute; inset: 0; }
  .scrubber[aria-disabled] { cursor: default; }
  .part { --done: 0; --long: 1; flex: var(--long) 1 0; min-width: 0; height: var(--space-tight); border-radius: var(--radius-round); overflow: hidden; background: var(--fill-quiet); }
  i { display: block; height: 100%; width: calc(100% * var(--done)); border-radius: var(--radius-round); background: color-mix(in srgb, currentColor var(--share), transparent); transition: background var(--motion); }
</style>
