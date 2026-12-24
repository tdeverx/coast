<script lang="ts">
  import Rows from '../../sidebar/parts/Rows.svelte'; import { useNav } from '../../sidebar/system/hub.svelte'; import type { HubPage } from '../coast.svelte'; import { requested, soon } from '../../shared/data';
  const nav = useNav(), go = (page: HubPage) => (e: MouseEvent) => (nav as unknown as { go: (p: HubPage, e: Event) => void }).go(page, e);
</script>
<Rows rows={[{ label: 'Later', icon: 'bookmark', note: '12', onclick: go({ kind: 'saved', name: 'Later' }) }, { label: 'Lists', icon: 'list', note: '7', onclick: go({ kind: 'saved', name: 'Lists' }) }, { label: 'Recently added', icon: 'plus', onclick: go({ kind: 'saved', name: 'Recently added' }) }, { label: 'Requests', icon: 'request', note: `${requested.length}`, onclick: go({ kind: 'requests' }) }, { label: 'Coming up', icon: 'calendar', note: `${soon.length}`, onclick: go({ kind: 'soon' }) }]} />
