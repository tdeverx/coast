<!-- Backstage as it fits in the hub. -->
<script lang="ts">
  import Group from '../../sidebar/parts/Group.svelte'; import Rows from '../../sidebar/parts/Rows.svelte'; import Button from '../../../components/Button.svelte'; import { useStage } from '../stage.svelte'; import Streams from './Streams.svelte'; import Wishes from './Wishes.svelte'; import Upkeep from './Upkeep.svelte'; let { out = false }: { out?: boolean } = $props(); const stage = useStage();
</script>
{#snippet full()}<Button actionSize="badge" contentSpec={{ text: 'Full page' }} onclick={e => stage.full(stage.page('all'), e)} />{/snippet}
<Group title="Playing now" count={stage.live.length} i={1} end={out ? full : undefined}><Streams /></Group><Group title="Asked for" count={stage.waitingOn.length || undefined} i={2}><Wishes /></Group><Group title="Look after" i={3}><Upkeep /></Group><Group i={4}><Rows rows={[{ label: 'Library', icon: 'library', note: '4.7 TB free', onclick: () => stage.full(stage.page('library')) }, { label: 'Members', icon: 'friends', note: '10', onclick: () => stage.full(stage.page('members')) }]} /></Group>
