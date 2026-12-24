<!-- What is coming in, as the week's bars are: made of the pictures themselves. They light up as they arrive. -->
<script lang="ts">
  import Plate from '../../../system/Plate.svelte'; import Icon from '../../../components/internal/Icon.svelte'; import { tall } from '../../shared/data'; import { useArrival } from '../arrival.svelte';
  const a = useArrival(), art = { jellyfin: ['winterkeep', 'saltglass', 'amber-route', 'understory', 'kestrel-station', 'low-sun', 'night-ferry', 'parallax-motel'], trakt: ['parallax-motel', 'night-ferry', 'glasshouse-nine', 'saltglass', 'emberline', 'paper-astronomers', 'winterkeep', 'hollow-tide'] };
  const about = { jellyfin: ['Your library', 2316], trakt: ['Everything you’ve watched', 1284] } as const;
</script>
{#each a.imports as k (k)}{@const at = a.done[k]}<Plate radius="24px"><div class="in"><div class="top"><Icon name={k} size={18} /><strong>{about[k][0]}</strong>{#if at === 1}<b><Icon name="checkCircle" size={18} /></b>{:else}<span class="nums">{Math.round(at * about[k][1]).toLocaleString()}</span>{/if}</div>
  <div class="bar" role="progressbar" aria-label={about[k][0]} aria-valuenow={Math.round(at * 100)}>{#each art[k] as id, i}<i class:on={at * art[k].length > i + .5}><img src={tall(id)} alt="" /></i>{/each}</div></div></Plate>{/each}
<style>
  .in { display: grid; gap: 12px; padding: 16px; } .top { display: flex; align-items: center; gap: 12px; height: 20px; } strong { flex: 1; font: var(--title); } span { font: 650 14px/20px var(--font-sans); } b { display: grid; }
  .bar { display: flex; gap: 4px; height: 56px; } i { flex: 1; border-radius: 9px; overflow: hidden; background: rgb(255 255 255 / .07); transition: flex var(--move); } img { width: 100%; height: 100%; object-fit: cover; display: block; opacity: 0; scale: 1.3; transition: opacity .5s ease, scale var(--move); } .on img { opacity: 1; scale: 1; }
</style>
