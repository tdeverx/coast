<!-- A stand-in for Coast behind the sidebars. Not a proposal. -->
<script lang="ts">
  import { fade } from 'svelte/transition';
  import Button from '../../components/Button.svelte'; import Label from '../../components/Label.svelte'; import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte';
  import { titles, wide, tall, recent } from '../shared/data'; import { useHub } from './system/hub.svelte'; import Face from '../../system/Face.svelte'; import Count from '../../system/Count.svelte'; import type { Entry } from './explorations';
  let { entry }: { entry: Entry } = $props(); const hub = useHub();
  const t = $derived(titles[hub.preview ?? entry.stage ?? 'saltglass']);
  const rows = [['Continue', ['kestrel-station', 'low-sun', 'parallax-motel', 'understory', 'emberline', 'night-ferry']], ['Recently added', [...recent, 'low-sun', 'night-ferry', 'saltglass', 'kestrel-station']]] as const;
</script>
<main class="stage" class:curtain={entry.id === 'curtain'} class:rail={entry.id === 'rail'} style:--r={hub.amount.right} style:--l={hub.amount.left} inert={innerWidth < 768 && (hub.left || hub.right)}>
  <div class="sheet scroller">
    <header class="top"><Button actionSize="regular" iconShape="circle" active={hub.left} controls="left" contentSpec={{ icon: 'menu', label: 'Places' }} onclick={() => hub.left = !hub.left} /><Label icon="coast" text="Coast" scale="large" />
      {#if !['rail', 'capsule'].includes(entry.id)}<button class="me" type="button" aria-label={`You, ${hub.waiting} waiting`} aria-expanded={hub.right} onclick={() => hub.right = !hub.right}><Face person={{ ...hub.me, status: hub.status }} size={40} />{#if hub.waiting}<span><Count value={hub.waiting} tone={hub.asks.some(a => a.kind === 'party') ? 'gold' : 'plain'} /></span>{/if}</button>{/if}</header>
    <section class="hero">{#key t.id}<div class="pic" transition:fade={{ duration: 360 }}><img class="w" src={wide(t.id)} alt="" /><img class="t" src={tall(t.id)} alt="" /></div>{/key}<ProgressiveBlur edge="bottom" size="60%" radius={12} steps={3} tint="black" tintOpacity={1} />
      <div><h1>{t.name}</h1><p>{hub.preview ? hub.place : t.meta}</p><span class="go"><Button actionSize="regular" contentSpec={{ text: 'Play', icon: 'play' }} /><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'bookmark', label: 'Later' }} /></span></div></section>
    {#each rows as [name, ids], r}<section class="shelf"><h2>{name}</h2><div class="scroller">{#each ids as id}<img class:tall={r} src={r ? tall(id) : wide(id)} alt={titles[id].name} />{/each}</div></section>{/each}
  </div>
</main>
<style>
  .stage { position: fixed; inset: 0; background: #000; } .sheet { position: absolute; inset: 0; background: #000; }
  .top { position: absolute; inset: 24px 48px auto; z-index: 3; display: flex; align-items: center; gap: 16px; } .me { position: relative; margin-left: auto; padding: 0; border: 0; border-radius: 50%; background: none; cursor: pointer; } .me span { position: absolute; top: -5px; right: -5px; }
  .hero { position: relative; height: min(76vh, 720px); overflow: hidden; } .pic, .pic img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 45%; } .t { display: none; } .hero > div:last-child { position: absolute; inset: auto 48px 32px; display: grid; gap: 8px; z-index: 1; opacity: calc(1 - var(--l) * 1.4); } .hero h1 { font: 850 58px/1 var(--font-sans); letter-spacing: -.035em; } .hero p { font: var(--title); color: var(--quiet-ink); } .go { display: flex; gap: 8px; margin-top: 8px; }
  .shelf { display: grid; gap: 12px; padding: 0 0 32px 48px; } .shelf h2 { font: 800 20px/28px var(--font-sans); } .shelf div { display: flex; gap: 16px; } .shelf img { flex: none; width: 280px; aspect-ratio: 16/9; object-fit: cover; border-radius: 20px; box-shadow: 0 0 0 1px rgb(255 255 255 / .1); } .shelf .tall { width: 168px; aspect-ratio: 2/3; }
  /* Curtain: the page itself is the thing that moves. */
  .curtain { perspective: 1500px; perspective-origin: 0 50%; background: none; z-index: 1; pointer-events: none; } .curtain .sheet { pointer-events: auto; overflow-x: hidden; } .curtain .sheet { border-radius: calc(28px * var(--r)); transform-origin: 0 50%; transform: translate3d(calc(var(--r) * 40px), 0, 0) rotateY(calc(var(--r) * 9deg)) scale(calc(1 - var(--r) * .32)); box-shadow: 0 40px 90px rgb(0 0 0 / .7), 0 0 0 1px rgb(255 255 255 / .16); }
  @media (min-width: 768px) { .rail .sheet { right: 84px; } }
  @media (max-width: 767px) { .w { display: none; } .t { display: block; } .top { inset: 16px 16px auto; } .hero { height: 68vh; } .hero > div:last-child { inset: auto 16px 24px; } .hero h1 { font-size: 34px; } .shelf { padding-left: 16px; } .shelf img { width: 220px; } .shelf .tall { width: 128px; } .curtain { --curtain-x: 0%; } .curtain .sheet { transform: translateY(calc(var(--r) * -78%)) scale(calc(1 - var(--r) * .1)); transform-origin: 50% 100%; } }
</style>
