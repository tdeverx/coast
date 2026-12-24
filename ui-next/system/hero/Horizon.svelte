<!-- Direction 1. Everything stands on one line. Above it is what the thing is, below it
     is what you can do, and the line itself says how far through you are. -->
<script lang="ts">
  import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte';
  import Segment from '../../components/SegmentedControl.svelte';
  import Face from '../Face.svelte';
  import { useMoves } from '../feel';
  import { fade } from 'svelte/transition';
  import type { Hero } from './hero'; import { land } from './flight';
  import Cover from './Cover.svelte'; import Words from './Words.svelte'; import Actions from './Actions.svelte'; import Meter from './Meter.svelte';
  let { hero, phone = false }: { hero: Hero; phone?: boolean } = $props();
  const moves = useMoves();
  let view = $state('');
  $effect(() => { view = hero.views?.[0] ?? ''; });
</script>
<section class="hero" class:tall={!!hero.art} class:muted={hero.muted} class:ridden={!!hero.line.riders} style:--tint={hero.tint} aria-label={hero.title}>
  {#key hero.id}
    <div class="world" aria-hidden="true" transition:fade={{ duration: moves.duration * .6 }}>
      <div class="sky">{#if hero.art}<img src={hero.art} alt="" style:object-position={hero.focus} />{:else}<span class="dusk"></span>{/if}</div>
      <div class="sea">{#if hero.art}<img src={hero.art} alt="" style:object-position={hero.focus} />{:else}<span class="dusk"></span>{/if}</div>
      <div class="veil">{#if hero.art}<ProgressiveBlur edge={phone ? 'bottom' : 'left'} size={phone ? '52%' : '62%'} radius={18} steps={4} />{/if}</div>
      <div class="shade"></div>
    </div>
  {/key}
  <div class="above">
    {#key hero.id}
      {#if hero.cover}<div class="stand" in:land|global={{ moves }}><Cover cover={hero.cover} stand /></div>{/if}
      <Words {hero} sizes={phone ? [28, 20] : [58, 34, 28]} logoHeight={phone ? 64 : 112} story={!phone} />
    {/key}
  </div>
  <div class="line"><Meter line={hero.line} />
    {#each hero.line.riders ?? [] as person, i (person.id)}<span class="rider" class:own={person.at !== undefined} style:left={person.at !== undefined ? `clamp(24px, ${person.at * 100}%, calc(100% - 24px))` : `calc(${(hero.line.at ?? 0) * 100}% + ${(i - 1) * 26}px)`}><Face {person} size={36} dot={false} /></span>{/each}
  </div>
  <div class="below">
    {#key hero.id}
      {#if hero.cover}<div class="mirror" aria-hidden="true"><Cover cover={hero.cover} stand /></div>{/if}
      <div class="do" in:moves.arrive|global={{ i: 3 }}><Actions {hero} out={phone ? 2 : 3} />{#if hero.line.text}<p class="state">{hero.line.text}</p>{/if}</div>
      {#if phone && hero.story}<p class="tale" in:moves.arrive|global={{ i: 4 }}>{hero.story}</p>{/if}
    {/key}
  </div>
  {#if hero.views}<div class="views"><Segment label="Sections" options={hero.views.map(value => ({ value, label: value }))} bind:value={view} /></div>{/if}
</section>
<style>
  .hero { --line: 440px; --under: 128px; position: relative; isolation: isolate; height: calc(var(--line) + var(--under)); color: #fff; transition: height var(--move); background: #000; }
  .tall { --line: clamp(480px, 68svh, 640px); }
  .hero:has(.views) { --under: 184px; }
  .world, .sky, .sea, .veil, .shade { position: absolute; inset: 0; overflow: hidden; } .world { z-index: -1; isolation: isolate; background: #000; }
  .sky { bottom: var(--under); } .sky img, .sea img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  /* The water: the same picture, turned over at the line and out of focus. */
  .sea { top: var(--line); height: var(--under); mask-image: linear-gradient(#000, rgb(0 0 0 / .5) 45%, transparent); }
  .sea img, .sea .dusk { inset: 0 -40px auto; width: calc(100% + 80px); height: var(--line); transform: scaleY(-1); max-width: none; filter: blur(9px) brightness(.5) saturate(1.15); }
  .dusk { position: absolute; inset: 0; background: radial-gradient(75% 95% at 22% 100%, color-mix(in oklab, var(--tint, #55617a) 78%, black), color-mix(in oklab, var(--tint, #55617a) 34%, black) 48%, transparent 100%); }
  .veil { bottom: var(--under); }
  /* Multiplied, so white artwork turns into its own dusk instead of going grey. */
  .shade { bottom: var(--under); mix-blend-mode: multiply; background: radial-gradient(86% 125% at 10% 100%, var(--night), color-mix(in srgb, var(--night) 88%, white) 40%, white 100%), linear-gradient(#555, white 150px); background-blend-mode: multiply; }
  .hero:not(.tall) .shade { display: none; }
  .muted :is(.sky, .sea) { filter: grayscale(1) brightness(.8); }
  .above { position: absolute; inset: auto var(--page) var(--under); display: flex; align-items: flex-end; gap: 32px; }
  .above > :global(.words) { padding-bottom: 26px; }
  .stand { flex: none; } .stand > :global(.cover) { box-shadow: 0 -12px 60px -10px rgb(0 0 0 / .45); }
  .line { position: absolute; inset-inline: 0; top: calc(var(--line) - 1px); z-index: 1; }
  .rider { position: absolute; top: 50%; translate: -50% -50%; transition: left var(--move); border-radius: 50%; box-shadow: 0 0 0 3px var(--live), 0 6px 18px rgb(0 0 0 / .5); } .rider.own { box-shadow: 0 0 0 3px #fff, 0 6px 18px rgb(0 0 0 / .5); }
  .below { position: absolute; inset: calc(var(--line) + 2px) var(--page) 0; display: flex; gap: 32px; }
  .mirror { flex: none; height: 112px; overflow: hidden; opacity: .42; mask-image: linear-gradient(#000, transparent); } .mirror > :global(.cover) { transform: scaleY(-1); filter: blur(1.5px); }
  .do { flex: 1; display: flex; align-items: center; justify-content: space-between; gap: 24px; height: 40px; margin-top: 26px; min-width: 0; }
  .state { font: 650 14px/20px var(--font-sans); color: var(--soft-ink); font-variant-numeric: tabular-nums; text-align: end; }
  .views { position: absolute; inset: auto var(--page) 20px; display: flex; }
  @media (max-width: 767px) {
    .hero { --line: 300px; --under: 214px; height: auto; padding-block: var(--line) 24px; } .tall { --line: 440px; } 
    .sky, .veil, .shade { bottom: auto; height: var(--line); }
    .shade { background: linear-gradient(to top, var(--night), color-mix(in srgb, var(--night) 88%, white) 42%, white 82%), linear-gradient(#666, white 110px); background-blend-mode: multiply; }
    .above { inset: 0 var(--page) auto; height: var(--line); gap: 16px; } .above > :global(.words) { padding-bottom: 16px; } .ridden .above > :global(.words) { padding-bottom: 30px; }
    .below { position: relative; inset: auto; display: grid; gap: 14px; padding: 18px var(--page) 0; height: auto; }
    .line { top: calc(var(--line) - 1px); } .mirror { display: none; }
    .do { flex-direction: column-reverse; align-items: flex-start; height: auto; margin: 0; gap: 14px; } .state { text-align: start; }
    .tale { font: 500 14px/1.6 var(--font-sans); color: var(--soft-ink); display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; }
    .views { position: relative; inset: auto; padding: 18px var(--page) 0; } .sea { height: 150px; }
  }
</style>
