<!-- The picture behind the way in. It starts far away and soft, comes closer with every step, and lands exactly where
     the home page keeps its picture, so there is no cut between the two. No library yet means no picture: a dark room. -->
<script lang="ts">
  import { cubicOut } from 'svelte/easing'; import { reduced } from '../../../system/feel'; import { large } from '../../demo/heroes'; import { useArrival } from '../arrival.svelte';
  let { blur, shade = 'middle', gone = false }: { blur: number; shade?: 'middle' | 'side' | 'low'; gone?: boolean } = $props(); const a = useArrival();
  const cross = (_n: Element, { leave = false } = {}) => ({ duration: reduced() ? 0 : leave ? 1500 : a.lit && a.step === 'tmdb' ? 1800 : 900, easing: cubicOut, css: (t: number) => leave ? '' : `opacity:${t}` });
  const settle = (node: HTMLElement) => { if (!reduced()) requestAnimationFrame(() => requestAnimationFrame(() => node.classList.add('near'))); };
</script>
<div class="behind" class:landing={a.landing} class:gone style:--blur={`${a.landing ? 0 : blur}px`} data-shade={shade} aria-hidden="true">
  <span class="dark"></span>
  {#key a.art}{#if a.art}<img src={large(a.art)} alt="" use:settle in:cross out:cross={{ leave: true }} />{/if}{/key}
  <i></i>
</div>
<style>
  .behind { position: absolute; inset: 0; overflow: hidden; background: #000; transition: height var(--slow), opacity .45s ease; height: 100%; --slow: 900ms cubic-bezier(.2, .8, .2, 1); inset-block-end: auto; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; max-width: none; scale: 1.18; filter: blur(var(--blur)); transition: scale 16s cubic-bezier(.3, .4, .4, 1), filter var(--slow); }
  img:global(.near) { scale: 1.06; }
  .dark { position: absolute; inset: 0; background: radial-gradient(60% 70% at 50% 0, color-mix(in srgb, var(--surface-hover) 60%, transparent), transparent); }
  i { position: absolute; inset: 0; transition: opacity var(--slow); } [data-shade=middle] i { background: radial-gradient(ellipse 60% 75% at top center, rgb(0 0 0 / .3), rgb(0 0 0 / .46) 45%, rgb(0 0 0 / .82)); } [data-shade=side] i { background: linear-gradient(to top, rgb(0 0 0 / .72), transparent 62%), linear-gradient(rgb(0 0 0 / .3), transparent 160px); } [data-shade=low] i { background: linear-gradient(rgb(0 0 0 / .22), rgb(0 0 0 / .66) 55%, rgb(0 0 0 / .84)); }
  /* Home keeps its picture in the top part of the page. */
  .landing { height: clamp(500px, 72svh, 700px); } .landing img { scale: 1; transition: scale var(--slow), filter var(--slow); } .landing i { opacity: 0; } .gone { opacity: 0; }
  @media (max-width: 767px) { .landing { height: 520px; } }
  @media (prefers-reduced-motion: reduce) { .behind, img, i { transition: none; } img { scale: 1; } }
</style>
