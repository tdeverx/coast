<!-- Only there to try things: which take is on, the others, and who reads along. -->
<script lang="ts">
  import { Button, Cell, Dialog, Stack, Text, screen } from '../../coastal';
  import type { Lead, Reading } from './reading.svelte';
  import { ways, type Way } from './ways';
  let { reading, onpick }: { reading: Reading; onpick: (way: Way) => void } = $props();
  const at = $derived(ways.indexOf(reading.way));
  const leads: Record<Lead, string> = { alone: 'Read alone', you: 'Party, you lead', june: 'Party, June leads' };
  let about = $state(false);
</script>

{#snippet all()}
  {#each ways as way, i (way.id)}<Cell icon={way.icon} label={`${i + 1} ${way.name}`} line={way.line} pressed={way === reading.way} onclick={() => onpick(way)} />{/each}
  <Cell heading label="Who reads" />
  {#each Object.entries(leads) as [id, label] (id)}<Cell icon={id === 'alone' ? 'user' : 'friends'} {label} pressed={reading.lead === id} onclick={() => (reading.lead = id as Lead)} />{/each}
  <Cell icon="info" label="About this take" onclick={() => (about = true)} />
{/snippet}

<Stack across><Button label={screen.phone ? `${at + 1} ${reading.way.name}` : `Take ${at + 1}, ${reading.way.name}`} menu={all} /></Stack>
<Dialog bind:open={about} title={`${at + 1} ${reading.way.name}`}>
  {#each [['What', reading.way.what], ['Good at', reading.way.good], ['Bad at', reading.way.bad]] as [name, says] (name)}<Stack gap="tight"><Text as="h3">{name}</Text><Text as="p" role="read" quiet>{says}</Text></Stack>{/each}
</Dialog>
