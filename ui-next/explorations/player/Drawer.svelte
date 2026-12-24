<!-- The hub's idea, along the bottom: no box, only cells on a soft edge. What follows what is on, in one line. -->
<script lang="ts">
  import Plate from '../../system/Plate.svelte'; import Icon from '../../components/internal/Icon.svelte'; import { wide } from '../shared/data'; import { useMoves } from '../../system/feel'; import { clock } from './library'; import { usePlayer } from './player.svelte';
  const p = usePlayer(), moves = useMoves(), s = $derived(p.shelf!); let line: HTMLElement;
  $effect(() => { const c = line?.children[p.now?.i ?? 0] as HTMLElement | undefined; if (c) line.scrollTo({ left: c.offsetLeft - line.clientWidth / 2 + c.offsetWidth / 2, behavior: 'smooth' }); });
</script>
<div class="drawer" role="group" aria-label="Up next" bind:this={line} in:moves.arrive={{ y: 24 }} out:moves.pop onpointerdown={e => e.stopPropagation()}>
  {#each s.list as e, i (i)}{@const on = p.now?.i === i}<div class="cell" class:done={e.done && !on}><Plate radius="20px" src={wide(e.art)} current={on} label={`Play ${e.name}`} onclick={() => p.pick(i)}>
    <span class="in"><span class="two"><strong>{e.name}</strong><span>{s.kind === 'album' ? clock(e.length) : `Episode ${i + 1}, ${Math.round(e.length / 60)} min`}</span></span>{#if on}<Icon name={p.now?.playing ? 'pause' : 'play'} />{:else if e.done}<Icon name="check" />{/if}</span></Plate></div>{/each}
</div>
<style>
  .drawer { position: absolute; left: calc(-1 * var(--page)); right: calc(-1 * var(--page)); bottom: calc(-1 * var(--shelf) + 4px); display: flex; gap: 8px; padding-inline: var(--page); overflow-x: auto; scrollbar-width: none; touch-action: pan-x; mask-image: linear-gradient(90deg, transparent, #000 var(--page), #000 calc(100% - var(--page)), transparent); }
  .cell { flex: none; width: 272px; height: 64px; } .done { opacity: .62; } .in { display: flex; align-items: center; gap: 12px; height: 100%; padding-inline: 16px; box-sizing: border-box; } .two { flex: 1; min-width: 0; text-shadow: 0 1px 6px rgb(0 0 0 / .6); } .in :global(svg) { width: 18px; height: 18px; flex: none; filter: drop-shadow(0 1px 3px rgb(0 0 0 / .6)); }
</style>
