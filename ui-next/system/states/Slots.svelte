<!-- Places where things go, the size the things will be. waiting: they are on their way, in their own colours if
     those are known. free: nothing has been put there yet. gone: they should be here and are not. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { shape = 'poster', count = 8, how = 'waiting', colours = [], lines = shape !== 'poster', first }: { shape?: 'poster' | 'wide' | 'square'; count?: number; how?: 'waiting' | 'free' | 'gone'; colours?: string[]; lines?: boolean; first?: Snippet } = $props();
</script>
{#each Array(count) as _, i}<div class="slot" data-how={how} data-shape={shape} aria-hidden={i || !first ? true : undefined} style:--i={i} style:--c={colours.length ? colours[i % colours.length] : undefined}>
  <span class="art">{#if !i && first}{@render first()}{/if}</span>{#if lines}<b style:width={`${52 + i * 17 % 30}%`}></b><b style:width={`${30 + i * 23 % 24}%`}></b>{/if}</div>{/each}
<style>
  .slot { flex: none; display: grid; gap: 8px; align-content: start; width: var(--shelf-card, 104px); --c: #aeb8d0; --fade: calc(1 - var(--i) * .09); opacity: var(--fade); } [data-shape=wide] { width: var(--shelf-wide, 184px); }
  .art { position: relative; display: grid; place-items: center; aspect-ratio: 2/3; border-radius: 16px; overflow: hidden; isolation: isolate; } [data-shape=wide] .art { aspect-ratio: 16/9; } [data-shape=square] .art { aspect-ratio: 1; }
  b { display: block; height: 10px; margin: 4px 2px 0; border-radius: 5px; background: rgb(255 255 255 / .14); } b + b { margin-top: 0; background: rgb(255 255 255 / .08); }
  .art::before { content: ''; position: absolute; inset: 0; z-index: -1; border-radius: inherit; box-shadow: inset 0 0 0 1px rgb(255 255 255 / .12), inset 0 1px 0 rgb(255 255 255 / .16); }
  [data-how=waiting] .art { background: linear-gradient(160deg, color-mix(in oklab, var(--c) 46%, black), color-mix(in oklab, var(--c) 14%, black)); }
  /* One light goes along the row, not a blink per card. */
  [data-how=waiting] .art::after { content: ''; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 20%, color-mix(in oklab, var(--c), white 45%) 50%, transparent 80%); opacity: .3; translate: -110% 0; animation: pass 2.6s calc(var(--i) * 140ms) cubic-bezier(.4, 0, .3, 1) infinite; }
  [data-how=free] .art { background: rgb(255 255 255 / .035); } [data-how=gone] .art { background: linear-gradient(160deg, #1b1f27, #101319); }
  @keyframes pass { 60%, to { translate: 110% 0; } }
  @media (prefers-reduced-motion: reduce) { .art::after { display: none; } }
</style>
