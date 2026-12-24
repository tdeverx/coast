<script lang="ts">
  import { flip } from 'svelte/animate';
  import Shell from '../parts/Shell.svelte'; import Me from '../parts/Me.svelte'; import Asks from '../parts/Asks.svelte'; import Group from '../parts/Group.svelte'; import NextUp from '../parts/NextUp.svelte'; import PersonRow from '../parts/PersonRow.svelte'; import NewsRow from '../parts/NewsRow.svelte'; import Rows from '../parts/Rows.svelte'; import Mini from '../parts/MiniWeek.svelte'; import Body from '../parts/WithNav.svelte';
  import { useHub } from '../system/hub.svelte'; const hub = useHub();
</script>
<Shell label="You"><Body>{#snippet children(nav)}
  <Me />
  {#if hub.asks.length || hub.answered}<Group><Asks /></Group>{/if}
  <Group i={1}><NextUp /></Group>
  <Group title="Friends" count={hub.online.length || undefined} i={2}>{#each hub.friends.slice(0, 4) as person (person.id)}<PersonRow {person} />{/each}</Group>
  {#if hub.unread}<Group title="New" count={hub.unread} i={3}>{#each hub.news.filter(n => n.unread).slice(0, 2) as item (item.id)}<NewsRow {item} />{/each}</Group>{/if}
  <Group title="Your week" i={4}><Mini /></Group>
  <Group i={5}><Rows rows={[{ label: 'Coming up', icon: 'calendar', note: 'Kestrel Station, 9 PM', onclick: e => nav.go({ kind: 'soon' }, e) }, { label: 'Requests', icon: 'request', note: '1 ready', onclick: e => nav.go({ kind: 'requests' }, e) }, { label: 'Personalise', icon: 'sliders', onclick: e => nav.go({ kind: 'settings' }, e) }]} /></Group>
{/snippet}</Body></Shell>
