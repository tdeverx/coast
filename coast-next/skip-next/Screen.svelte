<!-- The film, and what a way to the next episode does with it: lift it, shrink it, or let the next one in over it. Goes in the stage layer. -->
<script lang="ts">
  import { Button, Card, Hero, Plane, Shade, Swap, Text } from '../../coastal';
  import { useMotion } from '../../coastal/materials/linked.svelte';
  import type { Demo } from './demo.svelte';
  let { demo, onpress }: { demo: Demo; /** A press on the film itself. */ onpress: () => void } = $props();
  const { share, follow, fade } = useMotion();
  const next = $derived(demo.kind === 'next'), way = $derived(!next ? undefined : ({ 2: 'lifts', 3: 'shrinks', 5: 'slice', 9: 'card' } as Record<number, string>)[demo.idea]);
  const taken = $derived(next && demo.state === 'taken');
  /** The credits have the whole screen for a moment, then the film goes to its corner, and there it is a card. */
  let goes = $state(false), settled = $state(false);
  // by hand: a moment to see them, and about as long as the film takes to its corner
  $effect(() => { void demo.turn; goes = settled = false; if (!way || !demo.offers) return; const off = setTimeout(() => { goes = true; }, way === 'card' ? 1200 : 50), there = setTimeout(() => { settled = way === 'card'; }, 1900); return () => { clearTimeout(off); clearTimeout(there); }; });
  const lead = $derived({ id: demo.next.id, path: demo.next.title, name: demo.name, art: demo.next.art, facts: ['Season 2', 'Episode 2', '48 min'], story: 'The keeper follows a signal that should have gone out years ago.', note: `Starts in ${demo.left} seconds` });
  // by hand: made-up credits
  const credits = [['Written by', 'Ines Farrow'], ['Directed by', 'Tomas Reyn'], ['Mara', 'Edie Lund'], ['Keeper', 'Oskar Vale'], ['Music', 'Low Sun'], ['Edited by', 'Priya Nash']];
</script>

{#if way === 'card'}<div class="hero" inert={!demo.offers || !goes}><Hero full titles={[lead]}>{#snippet actions()}<Button material="clear" icon="play" label="Play now" onclick={demo.take} />{/snippet}</Hero></div>{/if}
<Plane past><div class="stage" class:clear={way === 'card'}><div class="on">
  {#key demo.turn}
    {#if way === 'card'}<div class="picture" {@attach fade(() => taken, 'refocus')}><img src={demo.next.art} alt="" /></div>
    {:else if next}<div class="picture"><img src={demo.next.art} alt="" /></div>{/if}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the same is a button in what stands over it) -->
    <div class="film" data-way={way} data-corner onclick={onpress} {@attach share('--go', () => way !== 'slice' && goes && demo.offers, 'push')} {@attach share('--gone', () => taken && way === 'lifts', 'push')} {@attach fade(() => way === 'lifts' || !(taken || settled), way === 'card' ? 'push' : 'refocus')}>
      <Swap id={demo.film} what={demo.film} by="fade">{#snippet children(art)}<img src={art} alt="" />{/snippet}</Swap>
      {#if next}<div class="dark"><Shade /></div><div class="credits">{#each credits as [what, who] (who)}<div class="role"><Text quiet>{what}</Text></div><div><Text>{who}</Text></div>{/each}</div>
      {:else}<div class="name" {@attach fade(() => demo.offers, 'refocus')}><Text role="hero">Kestrel Station</Text></div>{/if}
    </div>
    <!-- by hand: from a fifth of the screen to half of it as the time runs out, and then all of it -->
    {#if way === 'slice'}<div class="slice" data-corner {@attach share('--in', () => demo.offers || taken, 'push')} {@attach follow('--much', () => (taken ? 100 : 20 + 30 * (1 - demo.left / demo.over)), 'push', '')}><img src={demo.next.art} alt="" /></div>{/if}
  {/key}
</div></div></Plane>
{#if way === 'card'}<div class="back" inert={!settled} {@attach fade(() => settled, 'push')}><Card shape="wide" art={demo.film} name={demo.item.short!.name} line="Season 2, episode 1" caption="inside" badges={[{ id: 'credits', label: 'Credits' }]} corners={{ 'top-left': ['credits'] }} action={{ icon: 'fullscreen', label: 'Back to the credits', onclick: demo.leave }} onclick={demo.leave} /></div>{/if}

<style>
  .stage { position: absolute; inset: 0; pointer-events: auto; background: var(--canvas); }
  .on { position: absolute; inset: var(--space-section); }
  .picture, .film, .slice { position: absolute; inset: 0; overflow: hidden; }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .film { --go: 0; --gone: 0; --corner: calc(max(0, var(--go)) * var(--radius)); --side: var(--size-panel); background: var(--canvas); opacity: 0; visibility: hidden; }
  .film > :global(.swap), .film > :global(.swap > .slot) { height: 100%; }
  /* by hand: a little more than half of it goes up */
  .film[data-way='lifts'] { translate: 0 calc(max(var(--go) * 0.56, var(--gone) * 1.1) * -100%); }
  /* As wide as a panel, in the corner at the top, clear of the words. */
  .film[data-way='shrinks'] {
    --wide: calc(100% + (min(var(--size-panel), 100% / 2) - 100%) * var(--go));
    inset: calc(var(--space-edge) * var(--go)) calc(var(--space-edge) * var(--go)) auto auto;
    width: var(--wide);
    height: calc(100% + (min(var(--size-panel), 50vw) * 9 / 16 - 100%) * var(--go));
  }
  /* Down to a wide card, in the corner across from the words. */
  .film[data-way='card'] {
    --high: calc(100% + (var(--size-card) - 100%) * var(--go));
    inset: auto calc(var(--space-edge) * var(--go)) calc(var(--space-edge) * var(--go)) auto;
    width: calc(100% + (var(--size-card) * var(--shape-wide) - 100%) * var(--go));
    height: var(--high);
  }
  .film[data-way='card'] .credits { zoom: calc(1 - 0.55 * var(--go)); }
  .hero { position: absolute; inset: 0; pointer-events: auto; }
  .stage.clear { background: none; pointer-events: none; }
  .clear .film { pointer-events: auto; }
  .clear .picture { opacity: 0; visibility: hidden; }
  .back { position: absolute; right: var(--space-edge); bottom: var(--space-edge); pointer-events: auto; opacity: 0; visibility: hidden; }
  .dark { position: absolute; inset: 0; }
  .credits { position: absolute; inset: 0; display: grid; grid-template-columns: 1fr 1fr; align-content: center; gap: var(--space-gap); }
  /* Small, there is no reading them. */
  .film[data-way='shrinks'] .credits { zoom: calc(1 - 0.55 * var(--go)); }
  .role { text-align: end; }
  /* by hand: clear of what is in the picture */
  .name { position: absolute; inset: 0 var(--space-edge) 0 48%; display: grid; place-content: center; text-align: center; opacity: 0; visibility: hidden; }
  .slice { --much: 20; --in: 0; --corner: var(--radius); --side: var(--size-panel); left: auto; width: max(calc(var(--much) * 1%), var(--width-half)); translate: calc((1 - var(--in)) * 110%); border-start-end-radius: 0; border-end-end-radius: 0; }
  /* The picture keeps its size, and more of it comes into sight. */
  .slice img { position: absolute; left: 50%; width: 100vw; translate: -50%; }
  /* On a phone what picks an idea stands there, so it comes under that. */
  @media (max-width: 640px) { .film[data-way='card'] { inset: calc(4 * var(--size-control) * var(--go)) calc(var(--space-edge) * var(--go)) auto auto; } .back { top: calc(4 * var(--size-control)); bottom: auto; } .film[data-way='shrinks'] { top: calc(4 * var(--size-control) * var(--go)); } .name { left: var(--space-edge); padding-block-start: 40%; } }
</style>
