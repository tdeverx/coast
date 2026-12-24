<!-- A route: a hand of covers. Press it and the page lights only what is on it. -->
<script lang="ts">
  import { tall, useVerse } from '../verse.svelte'; let { i, wide = false }: { i: number; wide?: boolean } = $props(); const v = useVerse(), all = $derived(v.routeTitles(i)), done = $derived(v.done(all)), hand = $derived([...all.filter(t => !v.seen.has(t.id)), ...all].slice(0, 4));
  function pick(e: MouseEvent) { v.route = v.route === i ? null : i; v.strand = null; if (v.route !== null) (e.currentTarget as HTMLElement).closest('.leaf')?.scrollTo({ top: 0, behavior: 'smooth' }); }
</script>
<button type="button" class:on={v.route === i} class:wide aria-pressed={v.route === i} onclick={pick}><span class="hand">{#each hand as t, n (n)}<img src={tall(t)} alt="" style:--n={n - 1.5} style:z-index={4 - n} loading="lazy" draggable="false" />{/each}</span><span class="two"><strong>{v.u.routes[i][0]}</strong><span class="nums">{done} of {all.length}</span></span><span class="bar"><i style:width={`${done / all.length * 100}%`}></i></span></button>
<style>
  button { flex: none; width: 216px; display: grid; gap: 10px; padding: 0; border: 0; background: none; cursor: pointer; scroll-snap-align: start; } .wide { width: 100%; } .hand { position: relative; height: 168px; display: block; } img { position: absolute; left: 50%; bottom: 8px; width: 92px; height: 138px; margin-left: -46px; border-radius: 12px; object-fit: cover; transform-origin: 50% 130%; transform: rotate(calc(var(--n) * 7deg)) translateX(calc(var(--n) * 12px)); box-shadow: 0 6px 18px rgb(0 0 0 / .5), 0 0 0 1px rgb(255 255 255 / .14); transition: transform var(--move); }
  @media (hover: hover) { button:hover img { transform: rotate(calc(var(--n) * 10deg)) translateX(calc(var(--n) * 18px)) translateY(-4px); } } .on img { transform: rotate(calc(var(--n) * 10deg)) translateX(calc(var(--n) * 18px)) translateY(-4px); box-shadow: 0 6px 18px rgb(0 0 0 / .5), 0 0 0 2px #fff; }
  .bar { height: 3px; border-radius: 9px; background: rgb(255 255 255 / .18); overflow: hidden; } i { display: block; height: 100%; background: #fff; border-radius: inherit; transition: width var(--move); }
</style>
