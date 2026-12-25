<!-- The Faces switcher: the dial, a name, and how you look to others. The same in every take; only where it opens differs. -->
<script lang="ts">
  import FaceDial from '../../../system/FaceDial.svelte'; import Status from './Status.svelte'; import { useCoast } from '../coast.svelte';
  let { size = 120, at = $bindable(0), ondone }: { size?: number; at?: number; ondone?: () => void } = $props(); const coast = useCoast();
</script>
<FaceDial people={coast.faces} value={coast.face} onchange={id => coast.become(id)} {ondone} {size} bind:at><Status /></FaceDial>
