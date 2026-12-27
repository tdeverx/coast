<!--
  A row that always has one in the middle, like the frame of a film that is in front of the light. Scrolling the row, or a press on another, brings that one there.
  The others step back.
-->
<script lang="ts" generics="T">
  import { untrack, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { useMotion } from '../materials/linked.svelte';
  import { together } from '../materials/together';
  let { label, items, key, at = $bindable(0), above = false, children }: {
    /** For a screen reader. */
    label: string;
    /** All of them, in order. */
    items: T[];
    /** What tells one from another. */
    key: (item: T) => string;
    /** Which one is in the middle, counted from 0. */
    at?: number;
    /** Leaves the strip along the foot of the screen free, for what stands there. */
    above?: boolean;
    /** Draws one, all of them as wide as each other. Hears whether it is the one in the middle, and a way to bring it there. */
    children: Snippet<[item: T, middle: boolean, bring: () => void]>;
  } = $props();
  const { scroll } = useMotion();
  let row = $state<HTMLElement>(), stop = () => {}, gliding = false;
  const middleOf = (one: HTMLElement) => one.offsetLeft - row!.offsetLeft + one.offsetWidth / 2 - row!.clientWidth / 2;
  /** The nearest to the middle, while someone scrolls. */
  const look = () => {
    if (gliding || !row) return;
    let near = at, least = Infinity;
    [...row.children].forEach((one, i) => { const far = Math.abs(middleOf(one as HTMLElement) - row!.scrollLeft); if (far < least) { least = far; near = i; } });
    if (near !== at) at = near;
  };
  const theirs = () => { stop(); gliding = false; if (row) row.style.scrollSnapType = ''; };
  const start: Attachment<HTMLElement> = (node) => together(node, () => { const one = node.children[untrack(() => at)]; if (one instanceof HTMLElement) node.scrollLeft = middleOf(one); });
  let before = untrack(() => at);
  $effect(() => {
    const now = at, one = row?.children[now];
    if (now === before || !row || !(one instanceof HTMLElement)) return;
    before = now;
    const by = middleOf(one) - row.scrollLeft;
    // It got there by scrolling, and the browser brings it to rest itself.
    if (!gliding && Math.abs(by) < one.offsetWidth) return;
    stop(); gliding = true; row.style.scrollSnapType = 'none';
    stop = scroll(row, by, theirs);
  });
  const bring = (i: number) => { gliding = true; if (i !== at) at = i; };
  $effect(() => () => stop());
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex (the row scrolls, so the keyboard has to reach it) -->
<div class="frames" class:above role="group" aria-label={label} tabindex="0" bind:this={row} {@attach start} onscroll={look} onwheel={theirs} ontouchstart={theirs}>
  {#each items as item, i (key(item))}<div class="one">{@render children(item, i === at, () => bring(i))}</div>{/each}
</div>

<style>
  /* The first and the last can be in the middle too. */
  .frames { display: flex; gap: var(--space-nest); padding-block: var(--space-nest); overflow: auto hidden; overscroll-behavior-x: contain; scroll-snap-type: x mandatory; scrollbar-width: none; }
  .above { margin-block-end: calc(var(--reach-blur) - var(--space-gap)); }
  .one { flex: none; scroll-snap-align: center; }
  .frames::before, .frames::after { content: ''; flex: none; width: calc(100vw / 2); }
</style>
