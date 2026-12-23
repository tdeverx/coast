<script lang="ts">
  import Plate from '../../shared/Plate.svelte'; import { week, tall, minutes } from '../../shared/data'; import { useNav } from '../system/hub.svelte'; const nav = useNav();
  const total = (i: number) => week[i].items.reduce((a, [, m]) => a + m, 0), most = Math.max(...week.map((_, i) => total(i))), all = week.reduce((a, _, i) => a + total(i), 0);
</script>
<Plate label={`Your week, ${minutes(all)}`} onclick={e => nav.go({ kind: 'week' }, e)}><div class="mini"><span class="two"><strong class="nums">{minutes(all)}</strong><span>2h more than last week</span></span><span class="cols">{#each week as d, i}<i style:height={`${Math.max(14, total(i) / most * 100)}%`} style:background-image={`url(${tall(d.items[0][0])})`}></i>{/each}</span></div></Plate>
<style>.mini { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 16px; } strong { font: 850 20px/24px var(--font-sans) !important; letter-spacing: -.02em; } .cols { display: flex; align-items: flex-end; gap: 5px; height: 48px; } .cols i { width: 14px; border-radius: 5px; background-size: cover; background-position: 50% 45%; box-shadow: var(--art-edge); }</style>
