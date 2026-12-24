<!--
  What happened, on one line that runs down to now. It opens at now, or where you last looked when something is new since.
  Every row is a `Note`, the same one a toast says. What still needs an answer stands under now until it has one.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import type { Attachment } from 'svelte/attachments';
  import { useLink } from '../materials/linked.svelte';
  import Swap from '../materials/Swap.svelte';
  import Dot from './Dot.svelte';
  import Note from './Note.svelte';
  import { reads, type NoteContent } from './note';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  import { lay, short, since, time, type Moment } from './timeline';

  let { label, moments, now, looked = $bindable(), shown = true, ahead = $bindable() }: {
    /** For a screen reader. */
    label: string;
    /** In any order. Each is a note, when it happened, and whether it still waits for an answer. */
    moments: Moment[];
    /** The time, in milliseconds. The app keeps the clock. */
    now: number;
    /** When someone last saw all of it. It moves up to now by itself once now has been in sight. */
    looked: number;
    /** Whether it can be seen. Each time it opens it goes back to its place. */
    shown?: boolean;
    /** What is further down and out of sight, for a button that goes there: how many are new, or 0 for now itself. */
    ahead?: number;
  } = $props();
  const link = useLink();
  let list = $state<HTMLOListElement>(), scroller: HTMLElement | undefined;
  /** Where the line is drawn. It stays put for as long as someone is looking. */
  let mark = $state<number>(), seen = $state(untrack(() => looked)), caught = false;
  /** Answered while someone is looking: it says so where it stands, and only takes its place in the past the next time. */
  const held = new SvelteSet<string>(), there = new SvelteSet<string>(untrack(() => moments.map(({ note }) => note.id)));
  const placed = $derived(moments.map((moment) => (held.has(moment.note.id) ? { ...moment, waits: true } : moment)));
  const lines = $derived(lay(placed, now, seen, mark));
  const fresh = $derived(mark === undefined ? 0 : since(placed, mark));

  /** Holds on to a place while what is in it gets its size. Someone who scrolls lets go of it. */
  let anchor: 'looked' | 'now' | undefined, theirs = false, stop = () => {};
  const find = (kind: string) => list?.querySelector<HTMLElement>(`:scope > [data-kind='${kind}']`);
  /** The part of the scroller that no blur covers. */
  function sight() {
    const { top, bottom } = scroller!.getBoundingClientRect(), style = getComputedStyle(scroller!);
    return { top: top + (parseFloat(style.scrollPaddingTop) || 0), bottom: bottom - (parseFloat(style.scrollPaddingBottom) || 0) };
  }
  function target() {
    const line = anchor === 'looked' && find('looked');
    return Math.min(scroller!.scrollHeight - scroller!.clientHeight, line ? scroller!.scrollTop + line.getBoundingClientRect().top - sight().top : Infinity);
  }
  function hold() {
    if (!scroller || !anchor) return;
    scroller.scrollTo({ top: target(), behavior: 'instant' });
    link.moved([scroller]);
  }
  function look() {
    if (!scroller || !shown) return;
    const { bottom } = sight(), below = (kind: string) => { const line = find(kind); return !!line && line.getBoundingClientRect().bottom > bottom + 1; };
    const far = below('now');
    ahead = below('looked') ? fresh : far ? 0 : undefined;
    if (far) return;
    caught = true;
    // Something can have come in after the clock last moved.
    const latest = Math.max(now, ...moments.map(({ at }) => at));
    if (looked < latest) looked = latest;
  }
  /** Goes to what `ahead` counts. */
  export function forward() {
    if (!scroller) return;
    anchor = ahead ? 'looked' : 'now';
    theirs = false;
    stop();
    stop = link.glideTo(scroller, target);
  }

  // Made anew each time it opens, or kept: either way, gone means nothing is ahead.
  $effect(() => () => { ahead = undefined; });
  // Before anything is drawn, so it opens in its place and never jumps there.
  $effect.pre(() => {
    if (!shown) return;
    untrack(() => {
      held.clear();
      for (const { note, waits } of moments) if (waits) held.add(note.id);
      seen = looked;
      caught = false;
      mark = since(placed, looked) ? looked : undefined;
      anchor = mark === undefined ? 'now' : 'looked';
      theirs = false;
    });
  });
  $effect(() => { if (shown) untrack(() => { hold(); look(); }); });
  // Something new while someone is looking.
  $effect.pre(() => {
    const all = moments;
    untrack(() => {
      for (const { note, waits } of all) if (waits) held.add(note.id);
      if (!shown || anchor === 'now' || !caught || !since(placed, looked)) return;
      // They had seen everything and went back into the past, so the line moves to where they were.
      mark = seen = looked;
      caught = false;
    });
  });
  $effect(() => { void lines; untrack(look); });
  // A new row grows into the list, the others are simply there.
  $effect(() => { for (const { note } of moments) there.add(note.id); });

  const follow: Attachment<HTMLElement> = (node) => {
    let up = node.parentElement;
    while (up && !/auto|scroll/.test(getComputedStyle(up).overflowY)) up = up.parentElement;
    if (!up) return;
    scroller = up;
    const quit = new AbortController(), { signal } = quit;
    const scrolled = () => {
      // Someone took over. At the very end it holds on again.
      if (theirs) anchor = up.scrollHeight - up.clientHeight - up.scrollTop <= 1 ? 'now' : undefined;
      look();
    };
    up.addEventListener('scroll', scrolled, { signal, passive: true });
    for (const kind of ['wheel', 'touchstart', 'keydown'] as const) up.addEventListener(kind, () => { theirs = true; stop(); }, { signal, passive: true });
    const watch = new ResizeObserver(() => { hold(); look(); });
    watch.observe(node);
    watch.observe(up);
    return () => { quit.abort(); watch.disconnect(); stop(); scroller = undefined; };
  };
  // The row is pressed as a whole, so the note in it has no button for that itself.
  const plain = (note: NoteContent): NoteContent => ({ ...note, open: undefined });
</script>

{#snippet when(at: number, says = time(at))}<time datetime={new Date(at).toISOString()}><Text role="small" quiet counts>{says}</Text></time>{/snippet}

<ol aria-label={label} bind:this={list} {@attach follow}>
  {#each lines as line (line.key)}
    <li data-kind={line.kind} data-lit={line.kind === 'looked' || line.kind === 'now' || (line.kind === 'moment' && line.fresh && !line.moment.waits) || (line.kind === 'day' && line.lit) || undefined}>
      {#if line.kind === 'day'}<div class="says"><Text as="h3" quiet>{line.text}</Text></div>
      {:else if line.kind === 'moment'}
        {@const { note, at } = line.moment}
        {@render when(at, line.moment.waits ? short(at, now) : undefined)}<Dot full={line.fresh} />
        <Surface material="glass" size="panel" nest art={note.art} holds={!!note.open} label={note.open && [note.title, note.line].filter(Boolean).join(', ')} onclick={note.open}>
          <Swap id={there.has(note.id) ? reads(note) : undefined} what={there.has(note.id) ? note : undefined}>{#snippet children(said)}<Note note={plain(said)} />{/snippet}</Swap>
        </Surface>
      {:else}{@render when(line.at)}<Dot full /><Text as="h2" role="title">{line.kind === 'now' ? 'Now' : 'Last looked'}</Text>{/if}
    </li>
  {/each}
</ol>

<style>
  ol { --time: calc(var(--size-control) - var(--space-nest)); display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); margin: 0; padding: 0; list-style: none; }
  li { position: relative; display: grid; grid-template-columns: var(--time) var(--space-nest) minmax(0, 1fr); align-items: center; gap: var(--space-nest); }
  time { text-align: end; }
  .says { grid-column: 3; }
  /* The line itself, in two halves that leave the dot free and meet the next ones halfway. */
  li::before, li::after {
    content: '';
    position: absolute;
    left: calc(var(--size-control) + (var(--space-nest) - var(--size-line)) / 2);
    width: var(--size-line);
    background: var(--fill-quiet);
  }
  li::before { top: calc(var(--space-gap) / -2); bottom: calc(100% / 2 + var(--space-nest)); }
  li::after { top: calc(100% / 2 + var(--space-nest)); bottom: calc(var(--space-gap) / -2); }
  [data-kind='day']::before { bottom: calc(100% / 2); }
  [data-kind='day']::after { top: calc(100% / 2); }
  /* From where you last looked down to now it is lit. */
  [data-lit]::before, [data-lit]::after { background: var(--ink); }
  [data-kind='looked']::before, [data-kind='now']::after { background: var(--fill-quiet); }
  li:first-child::before, li:last-child::after { content: none; }
</style>
