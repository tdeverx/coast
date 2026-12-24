<!-- Take 1. The credits step aside and what's next was behind them all along. The credits keep rolling; press them to go back. -->
<script lang="ts">
  import Screen from '../parts/Screen.svelte'; import Go from '../parts/Go.svelte'; import Row from '../parts/Row.svelte'; import Shelf from '../parts/Shelf.svelte'; import Stars from '../../../system/Stars.svelte'; import Group from '../../sidebar/parts/Group.svelte'; import Plate from '../../shared/Plate.svelte'; import { Spring } from '../../../system/spring.svelte'; import { reduced, useMoves } from '../../../system/feel'; import { tall, wide, people } from '../../shared/data'; import type { Flow } from '../flow.svelte'; import type { Snippet } from 'svelte';
  let { flow, play }: { flow: Flow; play: Snippet } = $props(); const moves = useMoves(), c = $derived(flow.c), r = new Spring(0 as number, moves.spring), out = $derived(flow.stage === 'after' || flow.stage === 'next'); let art = $state<HTMLElement>();
  $effect(() => { r.set(out ? 1 : 0, { instant: reduced() }); });
</script>
<div class="room" aria-hidden="true" style:opacity={Math.min(1, r.current)}><img src={tall(c.next.art)} alt="" /><img src={tall(c.art)} alt="" /></div>
{#if out}<section class="column scroller" aria-label="What’s next" onpointerdown={e => { if (!(e.target as HTMLElement).closest('.go')) flow.hold(); }}>
  <div class="next" in:moves.arrive={{ i: 1 }}><div class="pic" bind:this={art}><img src={wide(c.next.art)} alt="" /></div>
    <div class="words"><p>{#if c.next.who}{c.next.path[0]}{:else}{c.next.path.join(', ')}{/if}</p><h1>{c.next.name}</h1><p class="facts">{#each c.next.facts as f}<span>{f}</span>{/each}</p><Go {flow} from={() => art ?? null} /></div></div>
  <Group i={3}><Plate><div class="rate"><span class="two"><strong>{c.name}</strong><span>{flow.stars ? 'Rated' : 'How was it?'}</span></span><Stars bind:value={flow.stars} label={`Rate ${c.name}`} /></div></Plate>
    {#if c.challenge}<Row art={c.way.art} title={c.way.name} line={c.way.at >= 12 ? 'You made it' : `${c.way.at} of 12, level with Mira`} icon="right" onclick={() => flow.climb = true} />{/if}
    {#if c.friend}<Row art={c.art} who={c.friend.id} title={people[c.friend.id].name} line={c.friend.line} icon="smile" onclick={() => {}} />{/if}</Group>
  {#if c.award}<Group title="Awards" i={4}><Shelf {flow} /></Group>{/if}
  <Group title="Or carry on with" i={5}>{#each c.more as m (m.name)}<Row art={m.art} title={m.name} line={m.line} icon="play" onclick={() => {}} />{/each}</Group>
</section>{/if}
<div class="page" style:--r={r.current} class:gone={flow.stage === 'next'}><div class="sheet"><Screen {c} />{#if flow.stage === 'after'}<button class="back" aria-label={`Back to ${c.name}`} onclick={() => flow.back()}></button>{/if}{@render play()}</div></div>
<style>
  .room { position: fixed; inset: 0; overflow: hidden; background: #05070c; } .room img { position: absolute; width: 100%; height: 130%; object-fit: cover; filter: blur(80px) saturate(1.3) brightness(.62); right: -20%; top: -15%; } .room img + img { left: -15%; right: auto; top: -15%; filter: blur(90px) brightness(.42); mask-image: linear-gradient(90deg, #000 50%, transparent); }
  .column { position: fixed; inset: 0 0 0 auto; width: var(--hub-width); padding: 24px 24px 96px; display: grid; align-content: start; gap: var(--group-gap); }
  .next { position: relative; } .pic { height: 212px; border-radius: 28px 28px 0 0; overflow: hidden; mask-image: linear-gradient(#000 45%, transparent); margin: 0 -4px; } .pic img { width: 100%; height: 100%; object-fit: cover; display: block; } .words { position: relative; margin-top: -72px; padding: 0 12px; display: grid; gap: 4px; text-shadow: 0 1px 10px rgb(0 0 0 / .55); } h1 { font: 850 34px/1.05 var(--font-sans); letter-spacing: -.035em; text-wrap: balance; } .words p { font: var(--title); color: rgb(255 255 255 / .84); } .facts { display: flex; gap: 16px; } .words > :global(.go) { margin-top: 12px; }
  .rate { display: flex; align-items: center; justify-content: space-between; height: var(--row); padding-inline: 16px 12px; gap: 12px; }
  .page { position: fixed; inset: 0; perspective: 1500px; perspective-origin: 0 50%; z-index: 3; pointer-events: none; } .sheet { position: absolute; inset: 0; pointer-events: auto; border-radius: calc(28px * var(--r)); transform-origin: 0 50%; transform: translate3d(calc(var(--r) * 40px), 0, 0) rotateY(calc(var(--r) * 9deg)) scale(calc(1 - var(--r) * .32)); box-shadow: 0 40px 90px rgb(0 0 0 / .7), 0 0 0 1px rgb(255 255 255 / .16); } .gone { opacity: 0; transition: opacity .3s .2s; }
  .back { position: absolute; inset: 0; border: 0; background: none; cursor: pointer; border-radius: inherit; }
  @media (max-width: 767px) { .column { inset: 17vh 0 0; width: auto; padding: 12px 16px 96px; } .sheet { transform-origin: 50% 100%; transform: translateY(calc(var(--r) * -84%)) scale(calc(1 - var(--r) * .1)); } .pic { height: 180px; } h1 { font-size: 28px; } }
</style>
