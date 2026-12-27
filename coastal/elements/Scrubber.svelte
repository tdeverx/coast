<!--
  Where something is, on one line from its start to its end. Press or drag along it to go somewhere else.
  The line is cut where a chapter begins, and where an intro, a recap or the credits begin and end.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import { resized } from '../materials/resized';
  import { hops, partsOf, place, type Chapter, type Playing, type Segment } from './playing';

  let { label, kind = 'film', at, length, onseek, chapters = [], segments = [], disabled = false, tall = false, look, step, says, moving = $bindable(), pointing = $bindable() }: {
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
    /** An intro and the like, in seconds. The line is cut at both ends of each. */
    segments?: Segment[];
    /** It still says where it is, and cannot be moved, like when someone else has the controls. */
    disabled?: boolean;
    /** All of what it stands in goes along the line, not only the line itself: the nearest thing around it that is `position: relative`. */
    tall?: boolean;
    /** What someone looks at, when that is not where it is: a dot on the line. A drag and the keys then move the dot, and the line stays lit up to `at`. */
    look?: number;
    /** How far an arrow key goes, for a line that does not count in seconds. */
    step?: number;
    /** A place on it in words, for a screen reader, when it is no time. */
    says?: (at: number) => string;
    /** Where it is being dragged to, in seconds, to say it somewhere. Nothing while nobody drags. */
    moving?: number;
    /** What a mouse points at, in seconds, to say what is there. Nothing while none does. */
    pointing?: number;
  } = $props();
  const now = $derived(Math.min(length, Math.max(0, (look === undefined ? moving : undefined) ?? at)));
  /** The dot, or without one where the line is lit up to. */
  const seen = $derived(look === undefined ? now : Math.min(length, Math.max(0, moving ?? look)));

  // The line answers as an icon does, by how much of its ink there is. Held, it stays as clear as pointed at: someone is looking at where it goes.
  const answer = useAnswer(() => !disabled, () => false);

  // How wide the line is, and how short a part of it may be, in px.
  let wide = $state(0), short = 0;
  const sized: Attachment<HTMLElement> = (node) => {
    short = parseFloat(getComputedStyle(node).getPropertyValue('--space-nest'));
    // It gets a little shorter while there are buttons beside it, which moves no cuts. by hand: less than a quarter of its width
    return resized(() => { if (Math.abs(node.offsetWidth - wide) > wide / 4) wide = node.offsetWidth; }, node);
  };
  const parts = $derived(partsOf({ length, chapters, segments }, wide ? (short / wide) * length : 0));
  const done = ({ from, to }: { from: number; to: number }): Attachment<HTMLElement> => (node) => {
    node.style.setProperty('--long', String(length ? (to - from) / length : 1));
    node.style.setProperty('--done', String(to > from ? Math.min(1, Math.max(0, (now - from) / (to - from))) : 0));
  };
  /** The cuts take room too, so it stands past those before it. */
  const dotted: Attachment<HTMLElement> = (node) => {
    node.style.setProperty('--seen', String(length ? seen / length : 0));
    node.style.setProperty('--cuts', String(Math.max(0, parts.findLastIndex(({ from }) => from <= seen))));
    node.style.setProperty('--all', String(parts.length - 1));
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
  const hop = $derived(step ?? (kind === 'book' ? 1 : hops.back)), far = $derived(step ? step * hops.back : hops.page);
  const steps: Record<string, number> = $derived({ ArrowLeft: -hop, ArrowDown: -hop, ArrowRight: hop, ArrowUp: hop, PageDown: -far, PageUp: far, Home: -Infinity, End: Infinity });
  function key(event: KeyboardEvent) {
    const by = steps[event.key];
    if (by === undefined || disabled) return;
    event.preventDefault();
    onseek(Math.min(length, Math.max(0, (look ?? at) + by)));
  }
</script>

<div class="scrubber" class:tall role="slider" tabindex="0" aria-label={label} aria-disabled={disabled || undefined} aria-valuemin={0} aria-valuemax={Math.round(length)} aria-valuenow={Math.round(seen)} aria-valuetext={says ? says(seen) : kind === 'book' ? `${place(kind, now)} of ${length}` : `${place(kind, now)} of ${place(kind, length)}`} onkeydown={key} data-ink={inkOf(Math.min(1, answer.steps), disabled)} {@attach drag} {@attach sized} {@attach answer.watch}>{#each parts as part (part.from)}<span class="part" {@attach done(part)}><i></i></span>{/each}{#if look !== undefined}<span class="dot" {@attach dotted}></span>{/if}</div>

<style>
  /* The line is thin, what you press is not. */
  .scrubber { display: flex; align-items: center; gap: var(--space-tight); height: var(--space-gap); border-radius: var(--radius-round); touch-action: none; cursor: pointer; pointer-events: auto; }
  .tall::before { content: ''; position: absolute; inset: 0; }
  .scrubber[aria-disabled] { cursor: default; }
  .part { --done: 0; --long: 1; flex: var(--long) 1 0; min-width: 0; height: var(--space-tight); border-radius: var(--radius-round); overflow: hidden; background: var(--fill-quiet); }
  /* It takes no room, so the line under it is as long as ever. It stands at the end of it and goes back from there. */
  .dot { --seen: 0; --cuts: 0; --all: 0; position: relative; flex: none; width: var(--space-gap); height: var(--space-gap); margin-inline-start: calc(-1 * (var(--space-gap) + var(--space-tight))); left: calc((100% - var(--all) * var(--space-tight)) * var(--seen) + var(--cuts) * var(--space-tight) - 100% + var(--space-nest)); border-radius: var(--radius-round); background: currentColor; }
  i { display: block; height: 100%; width: calc(100% * var(--done)); border-radius: var(--radius-round); background: color-mix(in srgb, currentColor var(--share), transparent); transition: background var(--motion); }
</style>
