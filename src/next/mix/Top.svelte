<!-- The search in the header of the sidebar while something is picked for the mix. -->
<script lang="ts">
  import { Stack } from 'coastal';
  import Found from '../search/Finds.svelte';
  import { Finds } from './adding.svelte';
  const finder = new Finds();
</script>

<Stack center><Found {finder} /></Stack>
