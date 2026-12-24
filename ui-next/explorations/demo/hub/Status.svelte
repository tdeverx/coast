<!-- How you look to others, or what another demo puts here for the face in front. -->
<script lang="ts">
  import SegmentedControl from '../../../components/SegmentedControl.svelte'; import { useCoast } from '../coast.svelte'; const coast = useCoast();
</script>
{#if coast.parts.under}{@render coast.parts.under()}{:else}<SegmentedControl label="Your status" value={coast.status} onchange={v => coast.status = v as typeof coast.status} options={[{ value: 'online', label: 'Online' }, { value: 'away', label: 'Away' }, { value: 'busy', label: 'Busy' }, { value: 'offline', label: 'Hidden' }]} />{/if}
