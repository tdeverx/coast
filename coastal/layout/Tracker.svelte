<!--
  How far someone is in something with parts: a universe, a collection, a show, a book, a series of books or comics. It is the bar of a player, for all of that at once:
  play at its end, the line with a name and times over it, and a jump at each side while someone is at it. The line is lit up to where they are, and goes along with what is on the screen.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { MediaQuery } from 'svelte/reactivity';
  import Button from '../elements/Button.svelte';
  import Media from '../elements/Media.svelte';
  import type { Chapter } from '../elements/playing';
  import Scrubber from '../elements/Scrubber.svelte';
  import Surface from '../elements/Surface.svelte';
  import Text from '../elements/Text.svelte';
  import Group from '../materials/Group.svelte';
  import { useLink } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import { waits } from '../tokens/hands';
  import { screen } from '../tokens/screen';
  import Along from './Along.svelte';
  import { Drop } from './hands.svelte';
  import Jump from './Jump.svelte';

  type There = { id: string; name: string; line?: string; art?: string; at: string; rest: string };
  let { label, at, length, look, chapters = [], step = 1, what, onlook, onback, onnext, start, end }: {
    /** What it is the line of, for a screen reader. */
    label: string;
    /** Where you are. The line is lit up to there. */
    at: number;
    /** How long all of it is, in whatever `at` counts in, like hours, episodes or pages. */
    length: number;
    /** What is on the screen now, from `Stops`. The line goes along with it. */
    look?: number;
    /** Its parts, whatever they are: phases, films, seasons, books or chapters. The line is cut where each of them begins. */
    chapters?: Chapter[];
    /** How far an arrow key goes. */
    step?: number;
    /** What is at a place on it: its name, a word about it, how far that is and what is left from there. With `art` that comes out over the line for whoever points or drags. */
    what: (at: number) => There;
    /** Hears where to go while it is dragged, and nothing once it is let go. */
    onlook: (to?: number) => void;
    /** To the one before what is on the screen. Left out, there is none. */
    onback?: () => void;
    /** To the one after it. */
    onnext?: () => void;
    /** The `bare` glass button at its left end, to play or read on from where you are. */
    start?: Snippet;
    /** Buttons at its right end, `bare` and without glass. */
    end?: Snippet;
  } = $props();
  const link = useLink(), finger = new MediaQuery('hover: none');
  let moving = $state<number>(), pointing = $state<number>(), home = $state<HTMLElement>(), track = $state<HTMLElement>(), wide = $state(0), beside = $state(false), near = $state(false);
  const now = $derived(what(moving ?? look ?? at));
  let held = false;
  $effect(() => { const to = moving; if (to !== undefined) { held = true; untrack(() => onlook(to)); } else if (held) { held = false; untrack(() => onlook()); } });
  // As in a player: there while a pointer means it, and always for a finger, which cannot point.
  const wanted = $derived(beside || moving !== undefined || pointing !== undefined), jumps = $derived(finger.current || screen.narrow || near);
  $effect(() => { const to = wanted, timer = setTimeout(() => { near = to; }, to ? waits.opens : waits.leaves); return () => clearTimeout(timer); });

  const ahead = new Drop<There & { spot: number }>(), aim = $derived(moving ?? pointing);
  $effect.pre(() => { const spot = aim, there = spot === undefined ? undefined : what(spot); untrack(() => ahead.set(there && { ...there, spot: spot! })); });
  const broad: Attachment<HTMLElement> = (node) => resized(() => { wide = node.offsetWidth; }, node);
  /** Right over that place, and never past the ends of the bar. */
  const placed: Attachment<HTMLElement> = (node) => {
    if (!ahead.what || !track || !home || !wide) return;
    const line = track.getBoundingClientRect(), whole = home.getBoundingClientRect(), share = length ? ahead.what.spot / length : 0;
    node.style.setProperty('--ahead', `${Math.min(whole.width - wide, Math.max(0, line.left - whole.left + share * line.width - wide / 2)).toFixed(2)}px`);
    link.run(() => false);
  };
</script>

{#snippet jump(back: boolean)}<Jump shown={jumps}><Button bare material="none" icon={back ? 'skipBack' : 'skip'} label={back ? 'The one before' : 'The next one'} disabled={!(back ? onback : onnext)} onclick={back ? onback : onnext} /></Jump>{/snippet}
{#snippet where()}<Along id={now.id} name={now.name} line={now.line} at={now.at} rest={now.rest} over={screen.narrow}>
  <div bind:this={track}><Scrubber tall {label} {at} look={look ?? at} {length} {chapters} {step} says={(to) => what(to).name} onseek={(to) => { onlook(to); onlook(); }} bind:moving bind:pointing /></div>
</Along>{/snippet}

<Group down>
  <div class="tracker" class:narrow={screen.narrow} bind:this={home}>
    {#if ahead.what}<div class="ahead" aria-hidden="true" inert {@attach broad} {@attach placed}><Surface material="glass" size="panel" nest fit connected={!ahead.out} onjoin={ahead.joined}>
      {#if ahead.what.art}<div class="shot"><Media size="fill" shape="wide" art={ahead.what.art} name="" /></div>{/if}
      <div class="what" class:alone={!ahead.what.art}><Text lines={1}>{ahead.what.name}</Text><Text role="small" quiet counts>{ahead.what.at}</Text></div>
    </Surface></div>{/if}
    <Surface material="glass" size="panel" shape="pill" nest anchored><div class="in">
      {#if screen.narrow}{@render where()}{/if}
      <div class="row">
        {#if start}<div class="start">{@render start()}</div>{/if}
        <div class="mid" {@attach (node) => pointed(node, (over) => { beside = over; })}>{@render jump(true)}{#if !screen.narrow}{@render where()}{/if}{@render jump(false)}</div>
        {#if end}<div class="end">{@render end()}</div>{/if}
      </div>
    </div></Surface>
  </div>
</Group>

<style>
  /* As wide as all the controls of a player, in the middle. */
  /* What is seen stands equally far apart, as in a player: a button of glass is all of its circle, one without is only its sign. */
  .tracker { --between: var(--space-gap); --sign: calc((var(--between) - (var(--size-control) - var(--size-icon))) / 2); position: relative; width: min(100%, var(--width-wide)); margin-inline: auto; pointer-events: auto; }
  .in { display: grid; grid-template-columns: minmax(0, 1fr); }
  .row { --outer-height: var(--size-control); display: flex; align-items: center; }
  .start, .end { flex: none; display: flex; }
  .start { margin-inline-end: calc(var(--between) / 2); }
  .end > :global(*) { margin-inline: var(--sign); }
  /* Over the row there is the line, so what is left of its width goes evenly between the buttons. */
  .narrow { --between: 0px; }
  .narrow .row { justify-content: space-between; }
  .narrow .mid, .narrow .end { display: contents; }
  .mid { flex: 1 1 0; display: flex; align-items: center; align-self: stretch; min-width: 0; }
  /* It starts out in the glass, and comes up out of its top. */
  .ahead { --ahead: 0px; position: absolute; left: var(--ahead); bottom: 100%; width: max-content; padding-block-end: var(--space-gap); }
  /* by hand: a picture that small still shows who is in it, as over a player */
  .shot { width: calc(4 * var(--size-control)); aspect-ratio: var(--shape-wide); }
  .what { display: flex; align-items: baseline; gap: var(--space-nest); padding-block-start: var(--space-nest); white-space: nowrap; }
  .what > :global(:first-child) { min-width: 0; }
  .what > :global(:last-child) { flex: none; }
  /* The picture says how wide it is, whatever it is called. */
  .shot + .what { contain: inline-size; }
  .alone { padding-block-end: var(--space-nest); }
</style>
