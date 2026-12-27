<!--
  Words that go along with what is heard: the lines of a song, or the sentences of a book that is read out. The one that is said has all of the ink, and the others come up from below and leave at the top.
  Someone can look ahead or back with a wheel or a finger. A moment after they stop it goes back to now.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { resized } from '../materials/resized';
  import { useSpring } from '../materials/spring';
  import { lasts, moves } from '../tokens/hands';
  import { lineAt, type Line } from './verse';
  import VerseLine from './VerseLine.svelte';
  let { label, lines, at, size = 'long', onseek }: {
    /** What it is of, for a screen reader. */
    label: string;
    lines: Line[];
    /** Where it is, in seconds. */
    at: number;
    /** `long` for a song, which has few words in a line. `title` for sentences. */
    size?: 'long' | 'title';
    /** To this moment: a press on a line. */
    onseek: (seconds: number) => void;
  } = $props();
  const now = $derived(lineAt(lines, at));
  let view = $state<HTMLElement>(), all = $state<HTMLElement>(), high = $state(0), looks = $state(0), looking: ReturnType<typeof setTimeout> | undefined;
  const up = useSpring('push', 0, () => { all?.style.setProperty('--up', `${-up.value.toFixed(2)}px`); });
  /** by hand: the line that is said stands a third of the way down, so there is more to come than there was */
  const place = $derived.by(() => { const line = high && all ? (all.children[Math.max(0, now)] as HTMLElement | undefined) : undefined; return line ? line.offsetTop + line.offsetHeight / 2 - high / 3 : 0; }); // by hand: a third from the top, so more is seen of what comes
  let first = true;
  $effect(() => { const to = place + looks; if (high) untrack(() => { if (first) up.at(to); else up.to(to); first = false; }); });
  $effect(() => () => { clearTimeout(looking); up.stop(); });
  const look = (by: number) => {
    looks = Math.min(Math.max(looks + by, -place - high / 3), (all?.offsetHeight ?? 0) - place - high / 3); // by hand: as said above
    clearTimeout(looking); looking = setTimeout(() => { looks = 0; }, lasts.glance * 1000);
  };
  const watch: Attachment<HTMLElement> = (node) => {
    const stop = new AbortController(), { signal } = stop, size = resized(() => { high = node.clientHeight; }, node);
    node.addEventListener('wheel', (event) => { event.preventDefault(); look(event.deltaY); }, { signal, passive: false });
    let held: number | undefined, from = 0, moved = false;
    node.addEventListener('pointerdown', (event) => { if (event.isPrimary && event.pointerType !== 'mouse') { held = from = event.clientY; moved = false; } }, { signal });
    node.addEventListener('pointermove', (event) => { if (held === undefined || !event.isPrimary) return; if (Math.abs(event.clientY - from) > moves.swipes) moved = true; if (moved) look(held - event.clientY); held = event.clientY; }, { signal });
    const drop = () => { held = undefined; };
    for (const name of ['pointerup', 'pointercancel'] as const) node.addEventListener(name, drop, { signal });
    node.addEventListener('click', (event) => { if (moved) { event.stopPropagation(); moved = false; } }, { signal, capture: true });
    return () => { stop.abort(); size(); };
  };
  const go = (line: Line) => { looks = 0; onseek(line.at); };
</script>

<div class="verse" role="group" aria-label={label} bind:this={view} {@attach watch}>
  <div class="all" data-size={size} bind:this={all}>{#each lines as line, i (line.at)}<VerseLine text={line.text} away={i - now} {size} onclick={() => go(line)} />{/each}</div>
</div>

<style>
  /* It runs out at both ends. by hand: the soft stretch is an eighth of it at the top and a quarter at the foot, where more of it waits */
  .verse { position: relative; height: 100%; overflow: hidden; touch-action: none; pointer-events: auto; mask-image: linear-gradient(transparent, var(--canvas) calc(100% / 8), var(--canvas) calc(100% * 3 / 4), transparent); }
  .all { --up: 0px; position: absolute; inset: 0 0 auto; display: grid; gap: var(--space-edge); transform: translateY(var(--up)); }
  [data-size='title'] { gap: var(--space-gap); }
</style>
