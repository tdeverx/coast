<!-- One piece as it is without anything set, alone. How else it can look is on its own page. -->
<script lang="ts">
  import { Stack, screen } from '../../index';
  import Screen from '../../tools/Screen.svelte';
  import type { Entry } from '../read';
  import { aboutOf, screenOf } from '../state.svelte';
  import Shown from './Shown.svelte';
  let { entry }: { entry: Entry } = $props();
  const about = $derived(aboutOf(entry));
</script>

{#if about.screen}<Screen phone={screen.phone} src={screenOf(entry.name, about.base ?? {})} label={entry.name} />
{:else}<Stack across={about.wide ? 'columns' : true}><Shown name={entry.name} options={about.base ?? {}} /></Stack>{/if}
