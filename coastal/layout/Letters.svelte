<!-- A long list with its letters along the right side, as a small upright `Segmented`. Press one, or draw a finger over them, and the list is there. They are only there while the list scrolls or a hand is near, and show where in it someone is. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Segmented from '../elements/Segmented.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import { turnedBy } from '../materials/turned';
  import { waits } from '../tokens/hands';
  let { label, marks, at, onto, children }: {
    /** For a screen reader. */
    label: string;
    /** Everything there is to go to, in its order. `says` is at most three signs. With `none` nothing does, and it cannot be chosen. */
    marks: { id: string; says: string; none?: boolean }[];
    /** Where the list is. */
    at?: string;
    /** Goes there. */
    onto: (id: string) => void;
    /** The list. */
    children: Snippet;
  } = $props();
  const { focus } = useMotion();
  let held = $state(false), near = $state(false), moves = $state(false), within = $state(false), rest: ReturnType<typeof setTimeout> | undefined;
  const shown = $derived(held || near || moves || within);
  const watch: Attachment<HTMLElement> = (node) => {
    /** Before anyone scrolled the list begins further down, so there is that much less room. */
    const lower = () => node.style.setProperty('--lower', `${Math.max(0, Math.round(node.getBoundingClientRect().y - turnedBy(node) - parseFloat(getComputedStyle(node).top)))}px`);
    const still = resized(lower, node, document.documentElement);
    const past = pointed(node, (is) => { near = is; }), off = new AbortController();
    addEventListener('scroll', () => { lower(); moves = true; clearTimeout(rest); rest = setTimeout(() => { moves = false; }, waits.settles); }, { passive: true, signal: off.signal });
    // A finger on them doesn't scroll the page, so the list stays where they sent it.
    node.addEventListener('touchmove', (event) => event.stopPropagation(), { passive: true, signal: off.signal });
    return () => { past(); still(); off.abort(); clearTimeout(rest); };
  };
</script>

<div class="letters">
  <div class="list">{@render children()}</div>
  {#if marks.length > 1}
    <div class="side" {@attach watch} onfocusin={({ target }) => { within = (target as Element).matches(':focus-visible'); }} onfocusout={() => { within = false; }}>
      <div class="marks" {@attach focus(() => shown)}>
        <Segmented {label} upright live size="small" options={marks.map(({ id, says, none }) => ({ value: id, label: says, disabled: none }))} bind:value={() => at ?? marks[0]!.id, onto} onhold={(on) => { held = on; }} />
      </div>
    </div>
  {/if}
</div>

<style>
  .letters { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--space-nest); }
  .list { min-width: 0; }
  /* Under the bar on top and down to the foot of the screen. It stands in the edge of the page, where a thumb finds it. */
  .side { --lower: 0px; position: sticky; top: calc(var(--outer-head, 0px) + var(--space-edge) + var(--size-control) + var(--space-nest)); display: grid; grid-template-rows: fit-content(100%); align-content: center; height: calc(100svh - var(--outer-head, 0px) - var(--outer-foot, 0px) - 2 * var(--space-edge) - var(--size-control) - var(--space-nest) - var(--lower)); margin-inline-end: calc(-1 * var(--space-gap)); }
  .marks { visibility: hidden; display: grid; min-height: 0; max-height: inherit; }
</style>
