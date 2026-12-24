<!-- The covers behind a number. They change places as you scrub. -->
<script lang="ts">
  import { flip } from 'svelte/animate'; import { tall, titles } from '../../shared/data'; import { useMoves } from '../../shared/feel';
  let { ids }: { ids: string[] } = $props(); const moves = useMoves();
</script>
<div class="covers" role="img" aria-label={ids.map(i => titles[i].name).join(', ')}>{#each ids as id, i (id)}<span animate:flip={moves.flip} in:moves.pop={{ from: .6 }} style:z-index={9 - i}><img src={tall(id)} alt="" draggable="false" /></span>{/each}</div>
<style>.covers { display: flex; flex: none; } span { display: block; width: 44px; height: 66px; border-radius: 9px; overflow: hidden; margin-left: -14px; box-shadow: 0 4px 14px rgb(0 0 0 / .45); position: relative; } span:first-child { margin-left: 0; } span::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: var(--chart-art-edge); } img { width: 100%; height: 100%; object-fit: cover; display: block; }</style>
