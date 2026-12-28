<!-- What stands in the header of the sidebar while something to watch is picked: the search, at hand however far the lists scroll. -->
<script lang="ts">
  import { Stack } from 'coastal';
  import Finds from './Finds.svelte';
  import type { Planning } from './planning.svelte';
  let { planning }: { planning: Planning } = $props();
  $effect(() => () => { if (planning.draft) planning.draft.finding = false; });
</script>

{#if planning.draft}<Stack center><Finds draft={planning.draft} {planning} /></Stack>{/if}
