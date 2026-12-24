<!--
  A list that can get long. Only what is on and near the screen exists, so a thousand things cost as much as twenty.
  Nothing jumps: what is not there yet has its room kept, and when it turns out to be higher or lower, the scroller goes along.
-->
<script lang="ts" generics="T">
  import { tick, untrack, type Snippet } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import type { Attachment } from 'svelte/attachments';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { around, guesses, lay, under, type Laid, type Window } from './lazy';

  let { label, items, key, kind = () => '', gap = 'gap', scroller = $bindable(), onlaid, children }: {
    /** For a screen reader. */
    label: string;
    /** All of them, in the order they stand. */
    items: T[];
    /** What tells one from another, and stays the same when it changes. */
    key: (item: T) => string;
    /** Things of one kind are about as high, like the days between the rows. It makes a better guess of what is not there yet. */
    kind?: (item: T) => string;
    /** What stands between them. */
    gap?: 'tight' | 'nest' | 'gap';
    /** What it scrolls in: the nearest thing round it that does. */
    scroller?: HTMLElement;
    /** Everything has its place, before the screen shows it. The moment to scroll somewhere, like to where someone was. */
    onlaid?: () => void;
    /** Draws one. */
    children: Snippet<[item: T]>;
  } = $props();
  const link = useLink(), { arrive, share } = useMotion();
  /** A pause this long is the end of a scroll, and of the way in. */
  const PAUSE = 160, SETTLED = 700;

  let list = $state<HTMLOListElement>(), space = $state(0), first = $state(0);
  // What has been measured, kept for when it comes back.
  const heights = new Map<string, number>(), like = guesses();
  let measured = $state(0);
  const laid = $derived.by(() => {
    void measured;
    return lay(items.map(key), (i) => heights.get(key(items[i]!)) ?? like.guess(kind(items[i]!), first), space);
  });

  let made = $state.raw<Window>({ first: 0, last: 0 });
  /** Whoever has the keyboard in one keeps it, however far away it scrolls. */
  let kept = $state<string>();
  /** How far off everything stands from where it should. While someone scrolls that is left alone, and put right after. */
  let off = $state(0), owed = 0;
  let reach = 0, seen = 0, tall = 0, busy = false, rest: ReturnType<typeof setTimeout> | undefined, alive = false;

  const rows = $derived.by(() => {
    const { at, index } = laid, last = Math.min(made.last, items.length), all: number[] = [];
    for (let i = made.first; i < last; i++) all.push(i);
    const extra = kept === undefined ? undefined : index.get(kept);
    if (extra !== undefined && !(extra >= made.first && extra < last)) { if (extra < made.first) all.unshift(extra); else all.push(extra); }
    return all.map((i, n) => ({ item: items[i]!, id: laid.keys[i]!, i, tall: at[i + 1]! - at[i]! - space, before: n ? at[i]! - at[all[n - 1]! + 1]! : Math.max(0, at[i]! + off) }));
  });
  const after = $derived(laid.at.at(-1)! - (rows.length ? laid.at[rows.at(-1)!.i + 1]! : space));

  /** Where one of them stands in the scroller, there or not: from the top of all that scrolls. */
  export function place(id: string): { top: number; high: number } | undefined {
    const i = laid.index.get(id);
    if (i === undefined || !list || !scroller) return undefined;
    return { top: scroller.scrollTop - above() + laid.at[i]! + off, high: laid.at[i + 1]! - laid.at[i]! - space };
  }
  /** How far the list has gone past the top of what it scrolls in. */
  const above = () => (scroller === document.scrollingElement ? 0 : scroller!.getBoundingClientRect().top) - list!.getBoundingClientRect().top;

  function look() {
    if (!scroller || !list) return;
    seen = above(); tall = scroller.clientHeight;
    if (!tall) return;
    const next = around(laid, seen - off, seen - off + tall, reach, made);
    if (next.first !== made.first || next.last !== made.last) made = next;
    // At the start there is no room left to be off in.
    if (off && (!busy || next.first === 0 || laid.at[next.first]! + off < 0)) { owed -= off; off = 0; }
  }

  /** Came in while someone was looking, and which of those have begun to open. */
  const late = new SvelteSet<string>(), opened = new SvelteSet<string>();

  // Something above has another height, or came or went. What is in sight stays where it is.
  let was: Laid | undefined;
  $effect.pre(() => {
    const next = laid;
    untrack(() => {
      const old = was;
      was = next;
      if (!old || !tall || !old.keys.length || !next.keys.length) return;
      let i = under(old, seen - off);
      while (i < old.keys.length && !next.index.has(old.keys[i]!)) i += 1;
      const now = next.index.get(old.keys[i] ?? '');
      if (now === undefined) return;
      const stood = old.at[i]! + off;
      if (Math.abs(stood - next.at[now]! - off) > 0.01) off = stood - next.at[now]!;
      made = around(next, seen - off, seen - off + tall, reach, old.keys.length === next.keys.length ? made : undefined);
      // What comes in under it, in sight, makes room for itself and comes into focus. Anything else is simply there.
      for (let n = now + 1; n < made.last; n++) if (!old.index.has(next.keys[n]!)) late.add(next.keys[n]!);
    });
  });

  /** After each change and before the screen shows it: read, scroll and look again, until nothing changes any more. */
  async function settle() {
    await tick();
    if (!alive || !scroller || !list) return;
    let news = 0;
    for (const node of list.children) news += Number(learn(node as HTMLElement));
    if (news) { measured += 1; return; }
    if (owed) { const by = owed; owed = 0; link.shift(scroller, by); }
    onlaid?.();
    look();
  }
  function learn(node: HTMLElement, height = parseFloat(getComputedStyle(node).height) || 0) {
    const id = ids.get(node), had = heights.get(id ?? '');
    if (id === undefined || !height || (had !== undefined && Math.abs(had - height) < 0.05)) return false;
    const item = items[laid.index.get(id) ?? -1];
    if (had === undefined && item !== undefined) like.learn(kind(item), height);
    heights.set(id, height);
    return true;
  }
  $effect(() => { void laid; void rows; void off; void scroller; void settle(); });

  const ids = new WeakMap<Element, string>();
  let watch: ResizeObserver | undefined;
  const row = (id: string): Attachment<HTMLElement> => (node) => {
    ids.set(node, id);
    watch?.observe(node);
    return () => { watch?.unobserve(node); late.delete(id); opened.delete(id); };
  };
  const room = (name: string, px: number): Attachment<HTMLElement> => (node) => node.style.setProperty(name, `${px}px`);

  const stand: Attachment<HTMLElement> = (node) => {
    let up = node.parentElement;
    while (up && !/auto|scroll/.test(getComputedStyle(up).overflowY)) up = up.parentElement;
    const found = up ?? (document.scrollingElement as HTMLElement), quit = new AbortController(), { signal } = quit;
    const style = getComputedStyle(node);
    space = parseFloat(style.rowGap) || 0;
    // Until one has been measured: as high as a row.
    first = parseFloat(style.minHeight) || 1;
    let wide = node.clientWidth;
    watch = new ResizeObserver((entries) => {
      let news = false;
      for (const { target, borderBoxSize } of entries) {
        if (target !== node && target !== found) { news = learn(target as HTMLElement, borderBoxSize[0]!.blockSize) || news; continue; }
        // Words wrap elsewhere now, so what is not there has another height too.
        if (node.clientWidth !== wide) { wide = node.clientWidth; heights.clear(); like.forget(); news = true; }
      }
      if (news) measured += 1; else void settle();
    });
    watch.observe(node);
    watch.observe(found);
    alive = true;
    const quiet = () => { busy = false; look(); };
    const scrolled = () => { busy = true; clearTimeout(rest); rest = setTimeout(quiet, PAUSE); look(); };
    (found === document.scrollingElement ? document : found).addEventListener('scroll', scrolled, { signal, passive: true });
    // First only what can be seen, so it opens at once, and then a little more on both sides.
    const more = setTimeout(() => { reach = found.clientHeight / 4; look(); }, SETTLED);
    node.addEventListener('focusin', ({ target }) => { kept = ids.get((target as Element).closest('[data-arrives]')!); }, { signal });
    node.addEventListener('focusout', ({ relatedTarget }) => { if (!node.contains(relatedTarget as Node | null)) kept = undefined; }, { signal });
    untrack(() => { scroller = found; });
    return () => { alive = false; quit.abort(); clearTimeout(rest); clearTimeout(more); watch?.disconnect(); scroller = undefined; };
  };

  // Its room is made closed, and opens from there.
  $effect(() => { const all = [...late]; void tick().then(() => { for (const id of all) opened.add(id); }); });
</script>

<ol aria-label={label} data-gap={gap} bind:this={list} {@attach stand} {@attach room('--after', after)}>
  {#each rows as { item, id, i, tall, before } (id)}
    <li data-arrives aria-setsize={items.length} aria-posinset={i + 1} class:late={late.has(id)} {@attach row(id)} {@attach room('--before', before)} {@attach room('--tall', tall)}
      {@attach late.has(id) ? share('--room', () => opened.has(id)) : undefined} {@attach arrive(() => late.has(id))}>{@render children(item)}</li>
  {/each}
</ol>

<style>
  ol { --after: 0px; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; min-height: var(--height-row); margin: 0; padding: 0; padding-block-end: var(--after); list-style: none; overflow-anchor: none; }
  li { --before: 0px; min-width: 0; margin-block-start: var(--before); }
  /* Its room opens from nothing, the gap that comes with it too. */
  .late { --room: 0; --tall: 0px; margin-block-end: calc((var(--room) - 1) * (var(--tall) + var(--between))); }
  [data-gap='tight'] { --between: var(--space-tight); gap: var(--space-tight); }
  [data-gap='nest'] { --between: var(--space-nest); gap: var(--space-nest); }
  [data-gap='gap'] { --between: var(--space-gap); gap: var(--space-gap); }
</style>
