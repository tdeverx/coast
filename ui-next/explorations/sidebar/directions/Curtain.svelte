<!-- The page steps aside and the hub was behind it all along. -->
<script lang="ts">
  import Shell from '../parts/Shell.svelte'; import Me from '../parts/Me.svelte'; import Asks from '../parts/Asks.svelte'; import Group from '../parts/Group.svelte'; import PersonRow from '../parts/PersonRow.svelte'; import Rows from '../parts/Rows.svelte'; import MiniWeek from '../parts/MiniWeek.svelte'; import WithNav from '../parts/WithNav.svelte'; import NewsRow from '../parts/NewsRow.svelte'; import { useHub } from '../system/hub.svelte'; import { tall } from '../../shared/data'; const hub = useHub();
</script>
<div class="room" aria-hidden="true" style:opacity={hub.amount.right}><img src={tall('hollow-tide')} alt="" /><img src={tall('night-ferry')} alt="" /></div>
{#if hub.right}<button class="back" aria-label="Back to Coast" onclick={() => hub.right = false}></button>{/if}
<Shell label="You" blur={false} still><WithNav>{#snippet children(nav)}
  <Me close={false} /><Asks /><Group title="Friends" count={hub.online.length} i={1}>{#each hub.friends.slice(0, 5) as person (person.id)}<PersonRow {person} />{/each}</Group>
  <Group title="New" i={2}>{#each hub.news.slice(0, 2) as item (item.id)}<NewsRow {item} />{/each}</Group><Group title="Your week" i={3}><MiniWeek /></Group>
  <Rows rows={[{ label: 'Coming up', icon: 'calendar', onclick: e => nav.go({ kind: 'soon' }, e) }, { label: 'Personalise', icon: 'sliders', onclick: e => nav.go({ kind: 'settings' }, e) }]} />
{/snippet}</WithNav></Shell>
<style>.room { position: fixed; inset: 0; z-index: 0; overflow: hidden; background: #05070c; } .room img { position: absolute; width: 90%; height: 120%; object-fit: cover; filter: blur(80px) saturate(1.3) brightness(.62); right: -20%; top: -10%; } .room img + img { left: -20%; right: auto; top: 20%; filter: blur(90px) brightness(.55); } .back { position: fixed; z-index: 3; inset: 0 var(--hub-width) 0 0; border: 0; background: none; cursor: pointer; outline-offset: -8px !important; } @media (max-width: 767px) { .back { inset: 0 0 auto; height: 17vh; } }</style>
