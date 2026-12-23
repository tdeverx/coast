<!-- Direction 3. The picture is left alone. Everything you read or press is on one piece
     of glass, and the main action fills up as you get through the thing. -->
<script lang="ts">
  import { fade } from 'svelte/transition';
  import Plate from '../Plate.svelte'; import Segment from '../../components/SegmentedControl.svelte';
  import { useMoves } from '../feel';
  import type { Hero } from './hero'; import { land } from './flight';
  import Cover from './Cover.svelte'; import Words from './Words.svelte'; import Actions from './Actions.svelte'; import Fill from './Fill.svelte';
  let { hero, phone = false }: { hero: Hero; phone?: boolean } = $props();
  const moves = useMoves();
  let view = $state(''), tall = $state(0), ready = $state(false);
  $effect(() => { view = hero.views?.[0] ?? ''; });
  $effect(() => { if (tall) requestAnimationFrame(() => ready = true); });
</script>
<section class="hero" class:staged={!hero.art && !!hero.cover} class:blank={!hero.art && !hero.cover} class:muted={hero.muted} style:--tint={hero.tint} aria-label={hero.title}>
  {#key hero.id}<div class="world" aria-hidden="true" transition:fade|global={{ duration: moves.duration * .6 }}>{#if hero.art}<img src={hero.art} alt="" style:object-position={hero.focus} />{:else}<span></span>{/if}</div>{/key}
  {#if !hero.art && hero.cover}{#key hero.id}<div class="stage"><div in:land|global={{ moves }}><Cover cover={hero.cover} /></div></div>{/key}{/if}
  <div class="slab" class:ready style:height={tall ? `${tall}px` : undefined}><Plate tint="color-mix(in srgb, var(--night) 74%, transparent)"><div class="measure"><div class="in" style:--tint={hero.tint} bind:offsetHeight={tall}>
    {#key hero.id}
      <div class="head">{#if hero.art && hero.cover}<div class="small" in:land|global={{ moves }}><Cover cover={hero.cover} /></div>{/if}
        <Words {hero} sizes={phone ? [28, 20] : [34, 28, 20]} logoHeight={phone ? 52 : 64} story={false} /></div>
      {#if hero.story}<p class="story" in:moves.arrive|global={{ i: 2 }}>{hero.story}</p>{/if}
      <div in:moves.arrive|global={{ i: 3 }}><Fill {hero} /></div>
      {#if hero.actions.length}<div class="rest" in:moves.arrive|global={{ i: 4 }}><Actions {hero} only="rest" out={phone ? 4 : 5} /></div>{/if}
      {#if hero.views}<div class="views" in:moves.arrive|global={{ i: 5 }}><Segment label="Sections" options={hero.views.map(value => ({ value, label: value }))} bind:value={view} /></div>{/if}
    {/key}
  </div></div></Plate></div>
</section>
<style>
  .hero { --high: clamp(520px, 74svh, 700px); position: relative; isolation: isolate; height: var(--high); color: #fff; transition: height var(--move); margin-bottom: 20px; } .blank { --high: 460px; }
  .world { position: absolute; inset: 0; z-index: -1; overflow: hidden; background: #000; } .world img { width: 100%; height: 100%; object-fit: cover; } .world::after { content: ''; position: absolute; inset: 0; background: linear-gradient(#0007, transparent 130px, transparent 76%, #000); }
  .world span { position: absolute; inset: 0; background: radial-gradient(70% 90% at 66% 50%, color-mix(in oklab, var(--tint, #55617a) 80%, black), color-mix(in oklab, var(--tint, #55617a) 30%, black) 58%, #000); }
  .muted .world { filter: grayscale(1) brightness(.8); }
  .stage { --edge: min(340px, 38svh); position: absolute; inset: 40px var(--page) 0 calc(var(--page) + var(--hub-width)); display: grid; place-items: center; } .stage :global(.cover) { --cover-radius: 16px; box-shadow: 0 40px 90px -20px rgb(0 0 0 / .75); }
  .slab { position: absolute; left: var(--page); bottom: 28px; width: var(--hub-width); } .ready { transition: height var(--move); }
  .measure { height: 100%; overflow: clip; overflow-clip-margin: 1px; border-radius: inherit; } .in { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; padding: 20px; }
  .slab :global(.on) { border-radius: inherit; }
  .head { display: flex; align-items: flex-end; gap: 16px; min-width: 0; } .small { --edge: 84px; --cover-radius: 10px; flex: none; } .head > :global(.words) { gap: 8px; }
  .story { font: 500 14px/1.6 var(--font-sans); color: var(--soft-ink); display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; text-wrap: pretty; }
  .rest > :global(.actions) { justify-content: space-between; } .rest { margin-block: -4px; } .views { display: flex; min-width: 0; }
  @media (max-width: 767px) {
    .hero { height: auto; padding-top: 300px; margin-bottom: 24px; } .blank { padding-top: 100px; } .staged { padding-top: 330px; } .world { bottom: 60px; }
    .slab { position: relative; left: auto; bottom: auto; width: auto; margin-inline: 8px; } .in { padding: 16px; } .stage { --edge: 190px; inset: 76px 0 auto; height: 240px; } .small { --edge: 72px; }
  }
</style>
