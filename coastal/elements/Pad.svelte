<!--
  One title a day, on a pad with a page for each. Torn off, the page falls and the next day lies under it.
  It answers like a `Card`, and the rest of its row steps back.
-->
<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import { useAnswer } from '../materials/answer.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Plane from '../materials/Plane.svelte';
  import Shade from '../materials/Shade.svelte';
  import Button from './Button.svelte';
  import Look from './Look.svelte';
  import Media from './Media.svelte';
  import { useNearby } from './nearby.svelte';
  import Text from './Text.svelte';
  type Page = { id: string; name: string; art: string; day: number; when: string };
  let { pages, at = $bindable(0), today, onclick, ontear }: {
    /** One for each day, in order. */
    pages: Page[];
    /** Which page is on top, counted from 0. */
    at?: number;
    /** Which page is today's. Pages before it come off by themselves, one after another, once someone sees it, so days away catch up without a word. */
    today?: number;
    /** Opens what is on the page. */
    onclick?: (page: Page) => void;
    /** Hears which page has come off. */
    ontear?: (page: Page) => void;
  } = $props();
  const { share, fade, focus } = useMotion(), answer = useAnswer(() => true, () => false), here = useNearby();
  let off = $state(false);
  // by hand: more pages than that under it only make it look like a book
  const left = $derived(pages.slice(at, at + 4)), top = $derived(left[0]), more = $derived(left.length > 1);
  // What was missed comes off on its own, but only while it can be seen.
  let seen = $state(false);
  const sight: Attachment<HTMLElement> = (node) => {
    const eye = new IntersectionObserver(([one]) => { seen = !!one?.isIntersecting; }, { threshold: 1 });
    eye.observe(node);
    return () => eye.disconnect();
  };
  $effect(() => { if (seen && !off && more && today !== undefined && at < today) off = true; });
  const gone = () => { const page = top; at += 1; off = false; if (page) ontear?.(page); };
</script>

<div class="pad" {@attach here.watch} {@attach sight}>
  {#each left.toReversed() as page (page.id)}
    {@const first = page.id === top?.id}
    <div class="page" data-under={left.indexOf(page)} inert={!first} {@attach share('--off', () => first && off, 'carry')} {@attach fade(() => !(first && off), 'carry', { gone })}>
      <Look near={first && here.near && !off} held={first && answer.steps > 2} aside={here.aside}><span class="sheet"><Media art={page.art} name="" /><span class="shade" data-corner><Shade edge="top" /></span></span></Look>
      <Plane><span class="words" {@attach focus(() => first, 'push')}><span class="day"><Text role="hero" counts>{page.day}</Text><Text>{page.when}</Text></span></span></Plane>
      {#if first}<button class="hit" type="button" data-corner aria-label={`${page.when} ${page.day}, ${page.name}`} onclick={() => onclick?.(page)} {@attach answer.watch}></button>{/if}
    </div>
  {/each}
  {#if more}<div class="tear"><Button bare size="small" material="clear" icon="down" label="Tear off" disabled={off} onclick={() => { off = true; }} /></div>{/if}
</div>

<style>
  .pad { --tall: var(--outer-card, var(--size-card)); position: relative; height: var(--tall); aspect-ratio: var(--shape-poster); }
  /* Those under it lie a line lower, so there is something left to tear. It comes loose at its right first, and falls. by hand: how far it turns and falls */
  .page { --off: 0; position: absolute; inset: 0; transform-origin: top left; transform: translateY(calc(var(--off) * 0.5 * var(--tall))) rotate(calc(var(--off) * 0.05turn)); }
  [data-under='1'] { top: var(--space-tight); }
  [data-under='2'] { top: var(--space-nest); }
  [data-under='3'] { top: calc(var(--space-nest) + var(--space-tight)); }
  .sheet { position: relative; display: block; }
  .shade { --corner: var(--outer-corner, var(--radius)); --side: var(--tall); position: absolute; inset: 0; overflow: hidden; }
  /* Words stand over all glass, so only the page on top has any. */
  .words { position: absolute; inset: 0; opacity: 0; visibility: hidden; pointer-events: none; }
  .day { position: absolute; inset: var(--space-gap) var(--space-gap) auto; display: grid; }
  .hit { --corner: var(--radius); --side: var(--tall); position: absolute; inset: 0; padding: 0; border: 0; background: none; cursor: pointer; pointer-events: auto; }
  .tear { position: absolute; top: var(--space-nest); right: var(--space-nest); pointer-events: auto; }
</style>
