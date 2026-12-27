<!--
  How far someone is in something with parts: a universe, a collection, a show, a book, a series of books or comics. One line goes through all of it, as a player's goes through a film.
  It is lit up to where they are, and a dot says what is on the screen. Dragged along, that goes with it, and what is there comes out over the line.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Media from '../elements/Media.svelte';
  import type { Chapter } from '../elements/playing';
  import Scrubber from '../elements/Scrubber.svelte';
  import Surface from '../elements/Surface.svelte';
  import Text from '../elements/Text.svelte';
  import Group from '../materials/Group.svelte';
  import { useLink } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import { Drop } from './hands.svelte';

  let { label, at, length, look, chapters = [], note, step = 1, says, glimpse, onlook, start, end }: {
    /** What it is the line of, for a screen reader. */
    label: string;
    /** Where you are. The line is lit up to there. */
    at: number;
    /** How long all of it is, in whatever `at` counts in, like hours, episodes or pages. */
    length: number;
    /** What is on the screen now, from `Stops`. */
    look?: number;
    /** Its parts, whatever they are: phases, films, seasons, books or chapters. The line is cut where each of them begins, and the one on the screen is named over it. */
    chapters?: Chapter[];
    /** A few words on the right, like how much of it is behind you. */
    note?: string;
    /** How far an arrow key goes. */
    step?: number;
    /** A place on it in words, for a screen reader. */
    says?: (at: number) => string;
    /** What is there, for whoever points or drags. */
    glimpse?: (at: number) => { art?: string; name: string; line?: string };
    /** Hears where to go while it is dragged, and nothing once it is let go. */
    onlook: (to?: number) => void;
    /** A button at its left end. */
    start?: Snippet;
    /** A button at its right end. */
    end?: Snippet;
  } = $props();
  const link = useLink();
  let moving = $state<number>(), pointing = $state<number>(), home = $state<HTMLElement>(), track = $state<HTMLElement>(), wide = $state(0);
  const now = $derived(moving ?? look ?? at), chapter = $derived(chapters.findLast((one) => one.at <= now) ?? chapters[0]);
  let held = false;
  $effect(() => { const to = moving; if (to !== undefined) { held = true; untrack(() => onlook(to)); } else if (held) { held = false; untrack(() => onlook()); } });
  const ahead = new Drop<{ at: number; art?: string; name: string; line?: string }>(), aim = $derived(moving ?? pointing);
  $effect.pre(() => { const to = aim, what = to === undefined ? undefined : glimpse?.(to); untrack(() => ahead.set(what && { at: to!, ...what })); });
  const broad: Attachment<HTMLElement> = (node) => resized(() => { wide = node.offsetWidth; }, node);
  /** Right over that place, and never past the ends of the line's glass. */
  const placed: Attachment<HTMLElement> = (node) => {
    if (!ahead.what || !track || !home || !wide) return;
    const line = track.getBoundingClientRect(), whole = home.getBoundingClientRect(), share = length ? ahead.what.at / length : 0;
    node.style.setProperty('--ahead', `${Math.min(whole.width - wide, Math.max(0, line.left - whole.left + share * line.width - wide / 2)).toFixed(2)}px`);
    link.run(() => false);
  };
</script>

<Group down>
  <div class="along" bind:this={home}>
    {#if ahead.what}<div class="ahead" aria-hidden="true" inert {@attach broad} {@attach placed}><Surface material="glass" size="panel" nest fit connected={!ahead.out} onjoin={ahead.joined}>
      {#if ahead.what.art}<div class="shot"><Media size="fill" shape="wide" art={ahead.what.art} name="" /></div>{/if}
      <div class="what" class:alone={!ahead.what.art}><Text lines={1}>{ahead.what.name}</Text>{#if ahead.what.line}<Text role="small" quiet lines={1}>{ahead.what.line}</Text>{/if}</div>
    </Surface></div>{/if}
    <Surface material="glass" size="panel" shape="pill" nest anchored><div class="in">
      {@render start?.()}
      <div class="line">
        <div class="lead"><div class="name"><Text lines={1}>{chapter?.title ?? label}</Text></div>{#if note}<Text quiet counts>{note}</Text>{/if}</div>
        <div bind:this={track}><Scrubber tall {label} {at} look={look ?? at} {length} {chapters} {step} {says} onseek={(to) => { onlook(to); onlook(); }} bind:moving bind:pointing /></div>
      </div>
      {@render end?.()}
    </div></Surface>
  </div>
</Group>

<style>
  .along { position: relative; pointer-events: auto; }
  .in { display: flex; align-items: center; }
  .line { position: relative; flex: 1; min-width: 0; padding-inline: var(--space-gap); }
  .lead { display: flex; align-items: end; gap: var(--space-nest); }
  .name { flex: 1; min-width: 0; }
  /* It starts out in the glass, and comes up out of its top. */
  .ahead { --ahead: 0px; position: absolute; left: var(--ahead); bottom: 100%; width: max-content; padding-block-end: var(--space-gap); }
  /* by hand: a picture that small still shows who is in it, as over a player */
  .shot { width: calc(4 * var(--size-control)); aspect-ratio: var(--shape-wide); }
  .what { display: grid; contain: inline-size; padding-block-start: var(--space-nest); }
  /* by hand: as wide as the picture would be */
  .alone { contain: none; padding: var(--space-nest); max-width: calc(4 * var(--size-control)); }
</style>
