<!--
  A list that can get long. Only what is on and near the screen exists, so a thousand things cost as much as twenty.
  Nothing jumps: what is not there yet has its room kept, and when it turns out to be higher or lower, the scroller goes along.
  The browser leaves that to the list: what stands under it, like a row that says more is coming, does not take the page along with it.
-->
<script lang="ts" generics="T">
  import { tick, untrack, type Snippet } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import type { Attachment } from 'svelte/attachments';
  import { useLink, useMotion } from '../materials/linked.svelte';
  import { resized } from '../materials/resized';
  import { turnedBy } from '../materials/turned';
  import { waits } from '../tokens/hands';
  import { holds } from './holds';
  import { around, guesses, lay, under, type Laid, type Window } from './lazy';

  let { label, items, key, kind = () => '', gap = 'gap', scroller = $bindable(), grows = false, heights = new Map(), onmove, onlaid, onend, onat, children }: {
    /** For a screen reader. */
    label: string;
    /** All of them, in the order they stand. */
    items: T[];
    /** What tells one from another, and stays the same when it changes. */
    key: (item: T) => string;
    /** Things of one kind are about as high, like the days between the rows. It makes a better guess of what is not there yet. */
    kind?: (item: T) => string;
    /** What stands between them. */
    gap?: 'tight' | 'nest' | 'gap' | 'section';
    /** What it scrolls in: the nearest thing round it that does. */
    scroller?: HTMLElement;
    /** What comes or goes grows and shrinks where it stands, and so does one that gets another place. For pictures alone, not for glass. Without it one that gets another place glides there. */
    grows?: boolean;
    /** What was measured, for whoever comes back to it later: hand the same one over again, and it is as long as it was right away. */
    heights?: Map<string, number>;
    /** Something glides to another place right now. For what stands next to one of them. */
    onmove?: () => void;
    /** Everything has its place, before the screen shows it. The moment to scroll somewhere, like to where someone was. */
    onlaid?: () => void;
    /** Less than a screen and a half is left of it, so what is still to come can be asked for. Said again whenever it changed and that is still so. */
    onend?: () => void;
    /** Another one stands at the top now: where someone scrolled to, or where `show` went, also when the end of the page keeps it lower. */
    onat?: (key: string) => void;
    /** Draws one. */
    children: Snippet<[item: T]>;
  } = $props();
  const link = useLink(), { arrive, leave, share, shifts } = useMotion();
  const glides = shifts(() => onmove?.());

  let list = $state<HTMLOListElement>(), space = $state(0), first = $state(0);
  // What has been measured, kept for when it comes back.
  const like = guesses();
  let measured = $state(0);
  const laid = $derived.by(() => {
    void measured;
    return lay(items.map(key), (i) => heights.get(key(items[i]!)) ?? like.guess(kind(items[i]!), first), space);
  });

  /** Measured for the first time just now. */
  const young = new Set<string>();
  let made = $state.raw<Window>({ first: 0, last: 0 });
  /** Whoever has the keyboard in one keeps it, however far away it scrolls. */
  let kept = $state<string>();
  /** How far off everything stands from where it should. While someone scrolls that is left alone, and put right after. */
  let off = $state(0), owed = 0;
  /** What it last said for that its end was near. */
  let told: Laid | undefined;
  let reach = 0, seen = 0, tall = 0, busy = false, rest: ReturnType<typeof setTimeout> | undefined, alive = false;

  /** Came in while someone was looking, and which of those have begun to open. */
  const late = new SvelteSet<string>(), opened = new SvelteSet<string>();

  const rows = $derived.by(() => {
    const { at, index } = laid, last = Math.min(made.last, items.length), all: number[] = [];
    for (let i = made.first; i < last; i++) all.push(i);
    const extra = kept === undefined ? undefined : index.get(kept);
    if (extra !== undefined && !(extra >= made.first && extra < last)) { if (extra < made.first) all.unshift(extra); else all.push(extra); }
    return all.map((i, n) => ({ item: items[i]!, id: laid.keys[i]!, i, tall: at[i + 1]! - at[i]! - space, before: n ? at[i]! - at[all[n - 1]! + 1]! : Math.max(0, at[i]! + off) }));
  });
  const after = $derived(laid.at.at(-1)! - (rows.length ? laid.at[rows.at(-1)!.i + 1]! : space));
  /** It is never lower than this, not even while something in it has yet to get its size, or the browser would scroll back. Unless room is opening, which does start from nothing. */
  const whole = $derived(late.size ? 0 : Math.max(0, laid.at.at(-1)! - space + off));

  /** Where one of them stands in the scroller, there or not: from the top of all that scrolls. */
  export function place(id: string): { top: number; high: number } | undefined {
    const i = laid.index.get(id);
    if (i === undefined || !list || !scroller) return undefined;
    return { top: scroller.scrollTop - above() + laid.at[i]! + off, high: laid.at[i + 1]! - laid.at[i]! - space };
  }
  let aim: string | undefined;
  /** Goes to one of them, there or not. It stays there while what is above it gets its size, until someone scrolls. */
  export function show(id: string) { aim = id; hold(); }
  function hold() {
    const one = aim === undefined ? undefined : place(aim);
    if (!one || !scroller || !list) return;
    const by = Math.round(one.top - parseFloat(getComputedStyle(list.firstElementChild ?? list).scrollMarginTop) - scroller.scrollTop);
    if (by) link.shift(scroller, by);
  }
  /** How far the list has gone past the top of what it scrolls in. */
  const above = () => (scroller === document.scrollingElement ? 0 : scroller!.getBoundingClientRect().top) - list!.getBoundingClientRect().top + turnedBy(list!);

  /** Which one it last said is at the top. */
  let topmost: string | undefined;
  function tops() {
    if (!onat || !list || !scroller || !laid.keys.length) return;
    const last = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop <= 1 && scroller.scrollTop > 1;
    const now = aim !== undefined && laid.index.has(aim) ? aim : last ? laid.keys.at(-1)! : laid.keys[under(laid, seen - off + parseFloat(getComputedStyle(list.firstElementChild ?? list).scrollMarginTop) + 1)]!;
    if (now !== topmost) onat((topmost = now));
  }
  function look() {
    if (!scroller || !list) return;
    seen = above(); tall = scroller.clientHeight;
    if (!tall) return;
    const next = around(laid, seen - off, seen - off + tall, reach, made);
    if (next.first !== made.first || next.last !== made.last) made = next;
    if (onend && told !== laid && laid.at.at(-1)! + off - seen - tall < 1.5 * tall) { told = laid; onend(); } // by hand: as said above
    tops();
    // At the start there is no room left to be off in.
    if (off && (!busy || next.first === 0 || laid.at[next.first]! + off < 0)) { owed -= off; off = 0; }
  }

  // Something above has another height, or came or went. What is in sight stays where it is.
  let was: Laid | undefined;
  /** Where everything stood on the screen before the list changed, until it has its new places. */
  let were: { at: Map<HTMLElement, number>; of: number; before: Laid } | undefined;
  /** The fewest that have to change places for the rest to stay in order. */
  const strays = (before: Laid) => {
    const both = laid.keys.filter((key) => before.index.has(key)), at = both.map((key) => before.index.get(key)!), best: number[] = [], prior: number[] = [];
    at.forEach((spot, i) => { let far = 1, from = -1; for (let j = 0; j < i; j++) if (at[j]! < spot && best[j]! >= far) { far = best[j]! + 1; from = j; } best[i] = far; prior[i] = from; });
    const stays = new Set<string>();
    for (let i = best.indexOf(Math.max(...best)); i >= 0; i = prior[i]!) stays.add(both[i]!);
    return new Set(both.filter((key) => !stays.has(key)));
  };
  /** Everyone goes from where it stood to where it stands now. */
  function rearrange() {
    if (!were || !list) return;
    const { at, of, before } = were, here = new Map([...list.children].map((node) => [(node as HTMLElement).dataset.key, node as HTMLElement])), moved = grows ? strays(before) : new Set<string>();
    were = undefined;
    if (grows && !link.still) {
      for (const [node, top] of at) {
        const id = node.dataset.key!;
        if (laid.index.has(id) && !moved.has(id)) continue;
        // A picture of it, since it is gone itself or already somewhere else.
        const gone = node.cloneNode(true) as HTMLElement;
        for (const name of ['key', 'arrives']) delete gone.dataset[name];
        gone.inert = true; gone.ariaHidden = 'true'; gone.classList.add('gone');
        gone.style.setProperty('--top', `${top - of}px`);
        list.append(gone);
        leave(gone);
      }
      for (const [id, node] of here) if (id && (moved.has(id) || (!before.index.has(id) && !late.has(id)))) arrive(undefined, true)(node);
    }
    glides.go(new Map([...at].filter(([node]) => !moved.has(node.dataset.key!))));
    onmove?.();
  }
  $effect.pre(() => {
    const next = laid;
    untrack(() => {
      const old = was;
      was = next;
      if (!old || !tall || !old.keys.length || !next.keys.length) return;
      // Something that was there before, not what was only now made next to it.
      if (alive && list && !were && (old.keys.length !== next.keys.length || old.keys.some((key, i) => key !== next.keys[i])) && old.keys.some((key) => next.index.has(key))) {
        const nodes = [...list.children].filter((node): node is HTMLElement => node instanceof HTMLElement && !!node.dataset.key);
        were = { at: glides.stood(nodes), of: list.getBoundingClientRect().top, before: old };
      }
      const top = under(old, seen - off), stays = (i: number) => next.index.has(old.keys[i]!);
      let i = top;
      while (i < made.last && (!stays(i) || young.has(old.keys[i]!))) i += 1;
      if (i >= made.last) for (i = top; i < old.keys.length && !stays(i);) i += 1;
      young.clear();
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
    // Whoever went all the way up or down is there, whatever was guessed on the way.
    const up = !made.first && scroller.scrollTop <= 1, down = made.last === items.length && scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop <= 1;
    if (owed) { const by = owed; owed = 0; if (!up && !down) link.shift(scroller, by); }
    hold();
    onlaid?.();
    look();
    rearrange();
  }
  function learn(node: HTMLElement) {
    const height = parseFloat(getComputedStyle(node).height) || 0, id = node.dataset.key, had = heights.get(id ?? '');
    if (id === undefined || !height || (had !== undefined && Math.abs(had - height) < 0.05)) return false;
    const item = items[laid.index.get(id) ?? -1];
    if (had === undefined) { young.add(id); if (item !== undefined) like.learn(kind(item), height); }
    heights.set(id, height);
    return true;
  }
  $effect(() => { void laid; void rows; void off; void scroller; void settle(); });

  let wide = 0;
  const sized = () => {
    if (!alive || !list) return;
    // Words wrap elsewhere now, so what is not there has another height too.
    if (list.clientWidth !== wide) { wide = list.clientWidth; heights.clear(); like.forget(); }
    void settle();
  };
  // Every row spans the list. Watch the list itself only while empty, so we hear a change in width
  // without hearing the height we just gave it from measuring the rows.
  $effect(() => { if (!rows.length && list) return resized(sized, list); });
  // One for all rows, and not made for each, or every change to the list would attach it anew.
  const row: Attachment<HTMLElement> = (node) => {
    const id = node.dataset.key!;
    const still = resized(sized, node);
    let stop: ReturnType<Attachment<HTMLElement>>;
    if (untrack(() => late.has(id))) { share('--room', () => opened.has(id))(node); stop = arrive(undefined, grows)(node); }
    return () => { stop?.(); still(); late.delete(id); opened.delete(id); };
  };

  const stand: Attachment<HTMLElement> = (node) => {
    let up = node.parentElement;
    // What only scrolls once there is more than fits says so beforehand, or this would take the page behind it.
    while (up && !('scrolls' in up.dataset) && !/auto|scroll/.test(getComputedStyle(up).overflowY)) up = up.parentElement;
    const found = up ?? (document.scrollingElement as HTMLElement), quit = new AbortController(), { signal } = quit;
    const style = getComputedStyle(node);
    space = parseFloat(style.rowGap) || 0;
    // Until one has been measured: as high as a row.
    first = parseFloat(style.scrollMarginTop) || 1;
    wide = node.clientWidth;
    // Holding on to what stands under a list that grows, the browser would go down with it, and more would be asked for without end.
    const still = resized(sized, found), free = holds(found, 'overflow-anchor', 'none');
    alive = true;
    const quiet = () => { busy = false; look(); }, lets = ({ defaultPrevented }: Event) => { if (!defaultPrevented) aim = undefined; };
    for (const by of ['wheel', 'touchmove', 'keydown'] as const) (found === document.scrollingElement ? document : found).addEventListener(by, lets, { signal, passive: true });
    const scrolled = () => { busy = true; clearTimeout(rest); rest = setTimeout(quiet, waits.pauses); look(); };
    (found === document.scrollingElement ? document : found).addEventListener('scroll', scrolled, { signal, passive: true });
    // First only what can be seen, so it opens at once, and then a little more on both sides. by hand: a quarter of what is in sight, once it lies still
    const more = setTimeout(() => { reach = found.clientHeight / 4; look(); }, waits.settles);
    node.addEventListener('focusin', ({ target }) => { kept = (target as Element).closest<HTMLElement>('[data-key]')?.dataset.key; }, { signal });
    // The browser also says this while what has the keyboard is taken off the page, and nothing may change just then.
    node.addEventListener('focusout', ({ relatedTarget }) => { if (!node.contains(relatedTarget as Node | null)) queueMicrotask(() => { if (!node.contains(document.activeElement)) kept = undefined; }); }, { signal });
    untrack(() => { scroller = found; });
    return () => { alive = false; glides.stop(); quit.abort(); clearTimeout(rest); clearTimeout(more); still(); free(); scroller = undefined; };
  };

  // Its room is made closed, and opens from there.
  $effect(() => { const all = [...late]; void tick().then(() => { for (const id of all) opened.add(id); }); });
</script>

<!-- The room is set together with what stands in it. A moment without, and the browser would scroll to where the list seemed to end. -->
<ol class:grows style:--own-after="{after}px" style:--own-whole="{whole}px" aria-label={label} data-gap={gap} bind:this={list} {@attach stand}>
  {#each rows as { item, id, i, tall, before } (id)}
    <li data-arrives data-key={id} style:--own-before="{before}px" style:--own-tall="{tall}px" aria-setsize={items.length} aria-posinset={i + 1} class:late={late.has(id)} {@attach row}>{@render children(item)}</li>
  {/each}
</ol>

<style>
  ol { --own-after: 0px; --own-whole: 0px; box-sizing: border-box; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; min-height: var(--own-whole); margin: 0; padding: 0; padding-block-end: var(--own-after); list-style: none; overflow-anchor: none; scroll-margin-top: var(--height-row); }
  /* As high as what is in it, never stretched: its height is what the list goes by. */
  li { scroll-margin-block-start: calc(var(--outer-head, 0px) + var(--space-edge) + var(--size-control) + var(--space-gap)); --own-before: 0px; align-self: start; min-width: 0; margin-block-start: var(--own-before); }
  .grows { position: relative; }
  .grows > :global(.gone) { --top: 0px; position: absolute; inset: var(--top) 0 auto; margin: 0; }
  /* Its room opens from nothing, the gap that comes with it too. */
  .late { --room: 0; --own-tall: 0px; margin-block-end: calc((var(--room) - 1) * (var(--own-tall) + var(--between))); }
  [data-gap='tight'] { --between: var(--space-tight); gap: var(--space-tight); }
  [data-gap='nest'] { --between: var(--space-nest); gap: var(--space-nest); }
  [data-gap='gap'] { --between: var(--space-gap); gap: var(--space-gap); }
  [data-gap='section'] { --between: var(--space-section); gap: var(--space-section); }
</style>
