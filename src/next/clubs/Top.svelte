<!-- The search in the header of the sidebar while something is picked for a club. -->
<script lang="ts">
  import { Stack } from 'coastal';
  import type { Hub } from '../hub/hub.svelte';
  import Finds from '../search/Finds.svelte';
  import { findsFor } from './adding.svelte';
  import { Picks } from './picks.svelte';
  let { hub }: { hub: Hub } = $props();
  const { adding } = $derived(hub.clubs), picks = $derived(adding && new Picks(hub.clubs, adding));
  const finder = $derived(adding && picks && findsFor(adding, picks, adding.as === 'suggest' ? 'Search for something to suggest' : 'Search for something to begin with'));
  $effect(() => () => { if (hub.clubs.adding) hub.clubs.adding.finding = false; });
</script>

{#if finder}<Stack center><Finds {finder} /></Stack>{/if}
