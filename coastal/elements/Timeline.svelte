<!--
  What happened, on one line that runs down to now. It opens at now, or where you last looked when something is new since.
  Every row is a `Note`, the same one a toast says. What still needs an answer stands under now until it has one.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import Lazy from '../layout/Lazy.svelte';
  import { useLink } from '../materials/linked.svelte';
  import Swap from '../materials/Swap.svelte';
  import Dot from './Dot.svelte';
  import Note from './Note.svelte';
  import { reads, type NoteContent } from './note';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  import { lay, short, since, time, type Line, type Moment } from './timeline';

  let { label, moments, now, looked = $bindable(), shown = true, ahead = $bindable(), onearlier }: {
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
    /** Someone came near the oldest of what is here: the moment to fetch what is older. What it adds comes in above, and they stay where they are. */
    onearlier?: () => void;
  } = $props();
  const link = useLink();
  let list = $state<Lazy<Line>>(), scroller = $state<HTMLElement>();
  /** Where the line is drawn. It stays put for as long as someone is looking. */
  let mark = $state<number>(), seen = $state(untrack(() => looked)), caught = false;
  /** Answered while someone is looking: it says so where it stands, and only takes its place in the past the next time. */
  const held = new SvelteSet<string>();
  const placed = $derived(moments.map((moment) => (held.has(moment.note.id) ? { ...moment, waits: true } : moment)));
  /** Nothing here says more than the minute, so in between the clock changes nothing. by hand: a minute */
  const minute = $derived(now - (now % 60_000));
  const lines = $derived(lay(placed, minute, seen, mark));
  const fresh = $derived(mark === undefined ? 0 : since(placed, mark));

  /** Holds on to a place while what is in it gets its size. Someone who scrolls lets go of it. */
  let anchor: 'looked' | 'now' | undefined, theirs = false, gliding = false, stood = 0, stop = () => {};
  /** How much of the scroller lies under a blur, above and below. */
  function hidden() {
    const style = getComputedStyle(scroller!);
    return { top: parseFloat(style.scrollPaddingTop) || 0, bottom: parseFloat(style.scrollPaddingBottom) || 0 };
  }
  const end = () => scroller!.scrollHeight - scroller!.clientHeight;
  function target() {
    const line = anchor === 'looked' && list?.place('looked');
    return Math.min(end(), line ? line.top - hidden().top : Infinity);
  }
  /** Someone took over. At the very end it holds on again. */
  function moved() {
    if (theirs && scroller!.scrollTop !== stood) anchor = end() - scroller!.scrollTop <= 1 ? 'now' : undefined;
    stood = scroller!.scrollTop;
  }
  function hold() {
    if (!scroller || gliding) return;
    // The browser only tells of a scroll later on.
    moved();
    if (!anchor) return;
    const to = target();
    if (Math.abs(scroller.scrollTop - to) < 1) return;
    scroller.scrollTo({ top: to, behavior: 'instant' });
    stood = scroller.scrollTop;
    link.moved([scroller]);
  }
  /** The oldest that is here, and how far the view stood from the end, so it stays put when older ones come in above it. */
  let oldest = Infinity, under = 0;
  function look() {
    if (!scroller || !shown) return;
    under = scroller.scrollHeight - scroller.scrollTop;
    // Within a view of the oldest, and only for someone who went there themselves.
    if (theirs && !anchor && scroller.scrollTop < scroller.clientHeight) onearlier?.();
    const foot = scroller.scrollTop + scroller.clientHeight - hidden().bottom, last = end() - scroller.scrollTop <= 1;
    const below = (id: string) => { const line = !last && list?.place(id); return !!line && line.top + line.high > foot + 1; };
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
    gliding = true;
    stop = link.glideTo(scroller, target, () => { gliding = false; });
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
  $effect(() => { if (shown && scroller) untrack(() => { hold(); look(); }); });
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
  $effect(() => {
    void lines;
    untrack(() => {
      const first = Math.min(...moments.map(({ at }) => at));
      if (scroller && !anchor && first < oldest && oldest !== Infinity) { scroller.scrollTo({ top: scroller.scrollHeight - under, behavior: 'instant' }); stood = scroller.scrollTop; link.moved([scroller]); }
      oldest = first;
      look();
    });
  });

  $effect(() => {
    const view = scroller;
    if (!view) return;
    const quit = new AbortController(), { signal } = quit;
    view.addEventListener('scroll', () => { moved(); look(); }, { signal, passive: true });
    for (const kind of ['wheel', 'touchstart', 'keydown'] as const) view.addEventListener(kind, () => { theirs = true; gliding = false; stop(); }, { signal, passive: true });
    return () => { quit.abort(); gliding = false; stop(); };
  });
  // The row is pressed as a whole, so the note in it has no button for that itself.
  const plain = (note: NoteContent): NoteContent => ({ ...note, open: undefined });
</script>

{#snippet when(at: number, says = time(at))}<time datetime={new Date(at).toISOString()}><Text role="small" quiet counts>{says}</Text></time>{/snippet}

<Lazy bind:this={list} bind:scroller {label} items={lines} key={(line) => line.key} kind={(line) => line.kind} onlaid={() => { hold(); look(); }}>{#snippet children(line)}
  <div class="line" data-kind={line.kind} data-end={line === lines[0] ? 'first' : line === lines.at(-1) ? 'last' : undefined} data-lit={line.kind === 'looked' || line.kind === 'now' || (line.kind === 'moment' && line.fresh && !line.moment.waits) || (line.kind === 'day' && line.lit) || undefined}>
    {#if line.kind === 'day'}<div class="says"><Text as="h3" quiet>{line.text}</Text></div>
    {:else if line.kind === 'moment'}
      {@const { note, at } = line.moment}
      {@render when(at, line.moment.waits ? short(at, minute) : undefined)}<Dot full={line.fresh} />
      {#if line.moment.quiet}<div class="quiet" data-ends="all"><Text as="p" role="small" quiet>{[note.title, note.line].filter(Boolean).join(', ')}</Text></div>
      {:else}<Surface material="glass" size={note.big === undefined ? 'panel' : 'row'} nest interactive art={note.art} whole={note.big === undefined ? undefined : !!note.big} holds={!!note.open} label={note.open && [note.title, note.line].filter(Boolean).join(', ')} onclick={note.open}>
        <Swap id={reads(note)} what={note}>{#snippet children(said)}<Note big={said.big} note={plain(said)} />{/snippet}</Swap>
      </Surface>{/if}
    {:else}{@render when(line.at)}<Dot full /><Text as="h2" role="title">{line.kind === 'now' ? 'Now' : 'Last looked'}</Text>{/if}
  </div>
{/snippet}</Lazy>

<style>
  .line { --time: calc(var(--size-control) - var(--space-nest)); position: relative; display: grid; grid-template-columns: var(--time) var(--space-nest) minmax(0, 1fr); align-items: center; gap: var(--space-nest); }
  time { text-align: end; }
  .says { grid-column: 3; }
  /* It starts where the words of any title do. */
  .quiet { --outer-ink: var(--space-gap); }
  /* The line itself, in two halves that leave the dot free and meet the next ones halfway. */
  .line::before, .line::after {
    content: '';
    position: absolute;
    left: calc(var(--size-control) + (var(--space-nest) - var(--size-line)) / 2);
    width: var(--size-line);
    background: var(--fill-quiet);
  }
  .line::before { top: calc(var(--space-gap) / -2); bottom: calc(100% / 2 + var(--space-nest)); }
  .line::after { top: calc(100% / 2 + var(--space-nest)); bottom: calc(var(--space-gap) / -2); }
  [data-kind='day']::before { bottom: calc(100% / 2); }
  [data-kind='day']::after { top: calc(100% / 2); }
  /* From where you last looked down to now it is lit. */
  [data-lit]::before, [data-lit]::after { background: var(--ink); }
  [data-kind='looked']::before, [data-kind='now']::after { background: var(--fill-quiet); }
  [data-end='first']::before, [data-end='last']::after { content: none; }
</style>
