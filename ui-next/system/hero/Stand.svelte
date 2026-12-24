<!-- The chosen hero. Words, then what you can do, over the picture. No progress line: how far you are is a few
     words beside the main action. A cover only when the page asks for one, a reflection only for people. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import ProgressiveBlur from '#lib/ui/components/ProgressiveBlur.svelte';
  import { useMoves } from '../feel';
  import type { Hero } from './hero';
  import Cover from './Cover.svelte'; import Words from './Words.svelte'; import Actions from './Actions.svelte';
  let { hero, phone = false, cover = false, reflect = false, full = false, scene, onprimary, onaction }: { /** Drawn where the picture would be. */ scene?: Snippet; /** Nothing under it, so it takes the whole window. */ full?: boolean; hero: Hero; phone?: boolean; cover?: boolean; reflect?: boolean; onprimary?: (e: MouseEvent) => void; onaction?: (label: string) => void } = $props();
  const moves = useMoves(), shown = $derived(cover ? hero.cover : undefined);
</script>
<section class="hero" class:tall={!!hero.art || !!scene} class:full class:drawn={!!scene && !hero.facts} class:reflect class:muted={hero.muted} class:covered={!!shown} style:--tint={hero.tint} aria-label={hero.title}>
  <div class="world" aria-hidden="true" data-hero-frame>
    <div class="sky" data-hero-frame>{#if scene}{@render scene()}{:else if hero.art}<img data-hero src={hero.art} alt="" style:object-position={hero.focus} />{:else}<span class="dusk"></span>{/if}</div>
    {#if reflect}<div class="sea">{#if hero.art}<img src={hero.art} alt="" style:object-position={hero.focus} />{:else}<span class="dusk"></span>{/if}</div>{/if}
    <div class="veil">{#if hero.art || scene}<ProgressiveBlur edge={phone ? 'bottom' : 'left'} size={phone ? '52%' : 'min(100%, calc(60% + var(--shift, 0px)))'} radius={18} steps={4} />{/if}</div>
    <div class="shade"></div>
  </div>
  <div class="stage">
    <div class="above">
      {#if shown}<div class="stand" in:moves.arrive|global={{ y: 28 }}><Cover cover={shown} stand={reflect} /></div>{/if}
      {#key hero.id}<div class="say"><Words {hero} sizes={phone ? [34, 28, 20] : [58, 34, 28]} logoHeight={phone ? 64 : 112} story={!phone || !!scene && !hero.facts} />
        {#if !reflect}{@render doing()}{/if}</div>{/key}
    </div>
    {#if reflect}<div class="below">{#if shown}<div class="mirror" aria-hidden="true"><Cover cover={shown} stand /></div>{/if}{@render doing()}</div>{/if}
  </div>
</section>
{#snippet doing()}<div class="do" in:moves.arrive|global={{ i: 4 }}><Actions {hero} out={phone ? 2 : 3} {onprimary} {onaction} />{#if hero.line.text}<p class="state">{hero.line.text}</p>{/if}</div>{/snippet}
<style>
  .hero { --line: 420px; position: relative; isolation: isolate; height: var(--line); color: #fff; background: #000; }
  .tall { --line: clamp(500px, 72svh, 700px); } .reflect { --under: 128px; height: calc(var(--line) + var(--under)); } .reflect.tall { --line: clamp(460px, 60svh, 600px); }
  .full.tall { --line: 100svh; } .full .above { bottom: 112px; } .hero.full:not(.reflect) .sky { mask-image: none; }
  .world, .sky, .sea, .veil, .shade { position: absolute; inset: 0; } .world { z-index: -1; isolation: isolate; } .sky, .sea, .veil { overflow: hidden; }
  .sky { bottom: var(--under, 0px); } .sky img, .sea img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; max-width: none; }
  .hero:not(.reflect) .sky { mask-image: linear-gradient(#000 58%, transparent); } :global(.carrying) .hero .sky { mask-image: none; }
  .sea { top: var(--line); height: var(--under); mask-image: linear-gradient(#000, rgb(0 0 0 / .5) 45%, transparent); }
  .sea img, .sea .dusk { inset: 0 -40px auto; width: calc(100% + 80px); height: var(--line); transform: scaleY(-1); filter: blur(9px) brightness(.5) saturate(1.15); }
  .dusk { position: absolute; inset: 0; background: radial-gradient(75% 95% at 22% 100%, color-mix(in oklab, var(--tint, #55617a) 78%, black), color-mix(in oklab, var(--tint, #55617a) 34%, black) 48%, transparent 100%); }
  .hero:not(.reflect) .dusk { background: radial-gradient(90% 105% at 24% 20%, color-mix(in oklab, var(--tint, #55617a) 78%, black), color-mix(in oklab, var(--tint, #55617a) 34%, black) 48%, transparent 100%); }
  .veil { bottom: var(--under, 0px); }
  .shade { bottom: var(--under, 0px); mix-blend-mode: multiply; background: radial-gradient(calc(82% + var(--shift, 0px)) 125% at 10% 100%, var(--night), color-mix(in srgb, var(--night) 88%, white) 40%, white 100%), linear-gradient(#555, white 150px); background-blend-mode: multiply; }
  .hero:not(.tall) .shade { display: none; } .muted :is(.sky, .sea) { filter: grayscale(1) brightness(.8); }
  .stage { position: absolute; inset: 0 var(--page); translate: var(--slide, 0px) 0; width: min(var(--room, 100%), 100% - 2 * var(--page)); inset-inline-end: auto; }
  .above { position: absolute; inset: auto 0 calc(var(--under, 0px) + 24px); display: flex; align-items: flex-end; gap: 32px; } .reflect .above { bottom: var(--under); }
  .say { display: grid; gap: 24px; min-width: 0; flex: 1; } .reflect .say { padding-bottom: 24px; }
  .stand { flex: none; } .stand > :global(.cover) { box-shadow: 0 -12px 60px -10px rgb(0 0 0 / .45); }
  .below { position: absolute; inset: calc(var(--line) + 2px) 0 0; display: flex; gap: 32px; }
  .mirror { flex: none; height: 112px; overflow: hidden; opacity: .42; mask-image: linear-gradient(#000, transparent); } .mirror > :global(.cover) { transform: scaleY(-1); filter: blur(1.5px); }
  .do { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 16px; min-width: 0; min-height: 40px; } .below .do { align-self: flex-start; margin-top: 24px; }
  .state { font: 650 14px/20px var(--font-sans); color: var(--soft-ink); font-variant-numeric: tabular-nums; }
  @media (max-width: 767px) {
    .hero:not(.reflect) .world { mask-image: linear-gradient(#000 78%, transparent); } :global(.carrying) .hero .world { mask-image: none; } .tall { --line: 520px; } .full.tall { --line: 100svh; } .full .above { bottom: 148px; } .hero.full .world { mask-image: none; } .reflect { --under: 88px; } .reflect.tall { --line: 400px; }
    .shade { background: linear-gradient(to top, var(--night), color-mix(in srgb, var(--night) 88%, white) 42%, white 82%), linear-gradient(#666, white 110px); background-blend-mode: multiply; }
    .drawn .shade { background: linear-gradient(to top, var(--night), color-mix(in srgb, var(--night) 60%, white) 34%, white 58%); }
    .above { gap: 16px; } .say { gap: 16px; } .mirror { display: none; } .below .do { margin-top: 16px; }
    .covered:not(.reflect) .above { flex-direction: column; align-items: flex-start; } .covered:not(.reflect) .say { width: 100%; flex: none; }
  }
</style>
