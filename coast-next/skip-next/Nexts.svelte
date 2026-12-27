<!-- The ways on to the next episode, by number. Goes in the player layer. The ones that move the film have their other half in `Screen`. -->
<script lang="ts">
  import { Button, Card, Ring, Surface, Text, screen, type CardBadge } from '../../coastal';
  import { useMotion } from '../../coastal/materials/linked.svelte';
  import type { Demo } from './demo.svelte';
  import InPill from './InPill.svelte';
  let { demo, rise, high = $bindable(0) }: { demo: Demo; /** How high what stands under it is, in px. */ rise: number; /** How high it is itself, for the blur under it. */ high?: number } = $props();
  const { focus, follow } = useMotion(), idea = $derived(demo.idea);
  const badges = $derived<CardBadge[]>([{ id: 'left', label: `Next in ${demo.left}` }, { id: 'stay', label: 'Stay with the credits', icon: 'close', bare: true, onclick: demo.leave }]);
  const corners = { 'top-left': ['left'], 'top-right': ['stay'] };
  const play = { icon: 'play' as const, label: 'Play now', onclick: () => demo.take() };
</script>

{#snippet does(plain = false)}<div class="does"><Button icon="play" label="Play now" material={plain ? 'none' : 'glass'} tinted={!plain} onclick={demo.take} /><Button label={idea === 3 ? 'Back to the credits' : 'Watch the credits'} material={plain ? 'none' : 'glass'} onclick={demo.leave} /></div>{/snippet}
{#snippet names()}<div class="names"><Text quiet counts>Next in {demo.left}</Text><Text as="h2" role="hero">{demo.name}</Text><Text quiet>{demo.next.title}, season 2, episode 2</Text></div>{/snippet}

{#if idea === 8}<InPill {demo} />
{:else if idea > 0 && idea < 8}
  <div class="spot" data-idea={idea} inert={!demo.offers} bind:clientHeight={high} {@attach follow('--rise', () => rise, 'push')} {@attach follow('--much', () => 20 + 30 * (1 - demo.left / demo.over), 'push', '')} {@attach focus(() => demo.offers)}>
    {#if idea === 1}
      <Card shape="wide" art={demo.next.art} name={demo.name} line="Season 2, episode 2" caption="inside" {badges} {corners} action={play} onclick={demo.take} />
    {:else if idea === 2 || idea === 3}
      <div class="lead">{@render names()}{@render does()}</div>
    {:else if idea === 4}
      <div class="head"><Text role="title">Season 2</Text><Button size="small" label="Watch the credits" onclick={demo.leave} /></div>
      <div class="season">
        <Card shape="wide" art={demo.next.art} name={demo.name} line="Episode 2" caption="inside" {badges} corners={{ 'top-left': ['left'] }} action={play} onclick={demo.take} />
        {#each demo.rest.slice(1) as one, i (one.id)}<div class="later"><Card shape="wide" art={one.art} name={one.short!.name} line={`Episode ${i + 3}`} caption="inside" onclick={demo.take} /></div>{/each}
      </div>
    {:else if idea === 5}
      <Surface material="none" size="panel" label="Play now" onclick={demo.take}><span class="in"><span class="names"><Text quiet counts>Next in {demo.left}</Text><Text role="long">{demo.name}</Text></span></span></Surface>
      <div class="close"><Button bare material="clear" icon="close" label="Stay with the credits" onclick={demo.leave} /></div>
    {:else if idea === 6}
      <div class="lead">{@render names()}{@render does(true)}</div>
    {:else if idea === 7}
      <div class="bubble"><Card shape="circle" art={demo.next.art} name={demo.name} {badges} corners={{ 'top-right': ['stay'] }} action={play} onclick={demo.take} /><Ring done={1 - demo.left / demo.over} /></div>
      <div class="tag"><Surface material="glass" size="small" shape="round" fit><Text role="small" counts>{screen.phone ? '' : `${demo.name}, `}{demo.left}</Text></Surface></div>
    {/if}
  </div>
{/if}

<style>
  .spot { --rise: 0px; position: absolute; right: var(--space-edge); bottom: calc(var(--space-edge) + var(--rise)); opacity: 0; visibility: hidden; }
  .spot:is([data-idea='2'], [data-idea='3'], [data-idea='4'], [data-idea='6']) { left: var(--space-edge); }
  .lead { display: grid; gap: var(--space-edge); max-width: var(--width-copy); }
  .names { display: grid; gap: var(--space-nest); text-align: start; }
  .does { display: flex; flex-wrap: wrap; gap: var(--space-gap); }
  /* Without glass the first one starts where the words do. */
  [data-idea='6'] .does { margin-inline-start: calc(-1 * var(--space-gap)); }
  .head { display: flex; align-items: center; justify-content: space-between; margin-block-end: var(--space-gap); }
  .season { display: flex; align-items: end; gap: var(--space-gap); margin-inline-end: calc(-1 * var(--space-edge)); overflow: visible; }
  .season > :global(*) { flex: none; }
  /* What comes later is smaller. */
  .later { --outer-card: var(--size-dial); }
  /* Over the slice in `Screen`, by the same share. */
  .spot[data-idea='5'] { --much: 20; right: 0; inset-block: 0; width: max(calc(var(--much) * 1%), var(--width-half)); }
  .in { display: flex; align-items: end; min-height: calc(100svh - 2 * var(--space-gap)); padding-block-end: var(--space-nest); }
  .close { position: absolute; top: calc(var(--space-edge)); right: var(--space-edge); }
  @media (max-width: 640px) { .close { top: calc(4 * var(--size-control)); } }
  .bubble { --outer-card: var(--size-dial); position: relative; width: max-content; margin-inline-start: auto; }
  .tag { display: grid; justify-items: end; margin-block-start: var(--space-nest); }
</style>
