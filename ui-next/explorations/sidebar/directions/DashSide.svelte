<!-- Beside a dash the sidebar keeps to people and to what is waiting; the widgets have the rest. -->
<script lang="ts">
  import Shell from '../parts/Shell.svelte'; import WithNav from '../parts/WithNav.svelte'; import Me from '../parts/Me.svelte'; import Asks from '../parts/Asks.svelte'; import Group from '../parts/Group.svelte'; import PersonRow from '../parts/PersonRow.svelte'; import NewsRow from '../parts/NewsRow.svelte'; import Rows from '../parts/Rows.svelte'; import { useHub } from '../system/hub.svelte'; const hub = useHub();
</script>
<Shell label="You"><WithNav>{#snippet children(nav)}<Me />
  {#if hub.asks.length || hub.answered}<Group><Asks /></Group>{/if}
  <Group title="Friends" count={hub.online.length || undefined} i={1}>{#each hub.friends.slice(0, 6) as person (person.id)}<PersonRow {person} />{/each}</Group>
  {#if hub.unread}<Group title="New" count={hub.unread} i={2}>{#each hub.news.filter(n => n.unread) as item (item.id)}<NewsRow {item} />{/each}</Group>{/if}
  <Group i={3}><Rows rows={[{ label: 'Personalise', icon: 'sliders', onclick: e => nav.go({ kind: 'settings' }, e) }]} /></Group>{/snippet}</WithNav></Shell>
