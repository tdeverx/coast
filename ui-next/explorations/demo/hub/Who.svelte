<!-- The Faces switcher: the dial, a name, and how you look to others. The same in every take; only where it opens differs. -->
<script lang="ts">
  import FaceDial from '../../../system/FaceDial.svelte'; import SegmentedControl from '../../../components/SegmentedControl.svelte'; import { household } from '../../shared/data'; import { useCoast } from '../coast.svelte';
  let { size = 120, at = $bindable(0), ondone }: { size?: number; at?: number; ondone?: () => void } = $props(); const coast = useCoast();
</script>
<FaceDial people={household} value={coast.profile} onchange={id => coast.become(id)} {ondone} {size} bind:at><SegmentedControl label="Your status" value={coast.status} onchange={v => coast.status = v as typeof coast.status} options={[{ value: 'online', label: 'Online' }, { value: 'away', label: 'Away' }, { value: 'busy', label: 'Busy' }, { value: 'offline', label: 'Hidden' }]} /></FaceDial>
