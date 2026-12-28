<!-- A long list with its letters along the right side, as a small upright `Segmented`. Press one, or draw a finger over them, and the list is there. They stay in sight for as long as the list is, and show where in it someone is. -->
<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Segmented from '../elements/Segmented.svelte';
  import Surface from '../elements/Surface.svelte';
  import Text from '../elements/Text.svelte';
  import Changing from '../elements/Changing.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import { pointed } from '../materials/pointed';
  import { resized } from '../materials/resized';
  import { waits } from '../tokens/hands';
  let { label, marks, at, onto, few = false, hides = false, large = false, children }: {
    /** For a screen reader. */
    label: string;
    /** Everything there is to go to, in its order. `says` is at most three signs, `name` is all of it, `many` how many stand there. With `none` nothing does, and it cannot be chosen. */
    marks: { id: string; says: string; name?: string; many?: number; none?: boolean }[];
    /** Where the list is. */
    at?: string;
    /** Goes there. */
    onto: (id: string) => void;
    /** Only a few at once, and they flow under the glass. That also happens where there is no room for all. */
    few?: boolean;
    /** Only there while the list scrolls or a hand is near. */
    hides?: boolean;
    /** While a hand is on them, the one it is at stands beside them, large. */
    large?: boolean;
    /** The list. */
    children: Snippet;
  } = $props();
  const { focus, follow } = useMotion();
  let held = $state(false), near = $state(false), moves = $state(false), within = $state(false), rest: ReturnType<typeof setTimeout> | undefined;
  const shown = $derived(!hides || held || near || moves || within);
  const one = $derived(marks.find(({ id }) => id === at) ?? marks[0]);
  let side = $state<HTMLElement>(), high = $state(0);
  /** Where the chosen one stands, so what is large stands beside it. */
  const place = () => {
    const node = side?.querySelector<HTMLElement>('[data-lg-segment][data-selected]');
    if (!node || !side) return;
    const box = node.getBoundingClientRect();
    high = box.y + box.height / 2 - side.getBoundingClientRect().y;
  };
  $effect(() => { if (large && held && at) void tick().then(place); });
  const watch: Attachment<HTMLElement> = (node) => {
    side = node;
    /** Before anyone scrolled the list begins further down, so there is that much less room. */
    const lower = () => node.style.setProperty('--lower', `${Math.max(0, Math.round(node.getBoundingClientRect().y - parseFloat(getComputedStyle(node).top)))}px`);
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
    <div class="side" class:few {@attach watch} onfocusin={() => { within = true; }} onfocusout={() => { within = false; }}>
      <div class="marks" {@attach focus(() => shown)}>
        <Segmented {label} upright live size="small" options={marks.map(({ id, says, none }) => ({ value: id, label: says, disabled: none }))} bind:value={() => at ?? marks[0]!.id, onto} onhold={(on) => { if (on) place(); held = on; }} />
      </div>
      {#if large}<div class="large" {@attach follow('--high', () => high, 'push')}><div class="says" {@attach focus(() => held)}>
        <Surface material="glass" shape="round" size="row" fit><Text role="title"><Changing text={one?.name ?? one?.says ?? ''} /></Text>{#if one?.many}<Text role="small" quiet counts>{one.many}</Text>{/if}</Surface>
      </div></div>{/if}
    </div>
  {/if}
</div>

<style>
  .letters { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--space-nest); }
  .list { min-width: 0; }
  /* Under the bar on top and down to the foot of the screen. It stands in the edge of the page, where a thumb finds it. */
  .side { --lower: 0px; position: sticky; top: calc(var(--space-edge) + var(--size-control) + var(--space-nest)); display: grid; align-content: center; height: calc(100svh - 2 * var(--space-edge) - var(--size-control) - var(--space-nest) - var(--lower)); margin-inline-end: calc(-1 * var(--space-gap)); }
  .marks { visibility: hidden; display: grid; min-height: 0; max-height: inherit; }
  .side:not(.few) { grid-template-rows: fit-content(100%); }
  .few .marks { max-height: var(--width-half); }
  .large { --high: 0px; position: absolute; inset: var(--high) calc(100% + var(--space-gap)) auto auto; display: grid; grid-template-rows: 0px; align-items: center; height: 0; pointer-events: none; }
  .says { visibility: hidden; width: max-content; }
</style>
