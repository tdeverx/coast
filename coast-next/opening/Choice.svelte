<!-- Only there to try things: which way is picked, the others, and what this one is good and bad at. -->
<script lang="ts">
  import { Button, Cell, Dialog, Stack, Text, screen } from '../../coastal';
  import type { Going } from './going.svelte';
  import { ways } from './ways';
  let { going }: { going: Going } = $props();
  const at = $derived(ways.indexOf(going.way)), turn = (by: number) => going.pick(ways[(at + by + ways.length) % ways.length]!);
  let about = $state(false);
</script>

{#snippet all()}
  {#if screen.phone}<Cell icon="info" label="About this one" onclick={() => (about = true)} />{/if}
  {#each ways as way, i (way.id)}<Cell icon={way.icon} label={`${i + 1} ${way.name}`} line={way.line} pressed={way === going.way} onclick={() => going.pick(way)} />{/each}
{/snippet}

<Stack across>
  {#if !screen.phone}<Button bare icon="left" label="Previous way" onclick={() => turn(-1)} />{/if}
  <Button label={screen.phone ? `${at + 1} ${going.way.name.split(' ')[0]}` : `${at + 1} ${going.way.name}`} menu={all} />
  {#if !screen.phone}<Button bare icon="right" label="Next way" onclick={() => turn(1)} /><Button bare icon="info" label="About this one" opens="dialog" onclick={() => (about = true)} />{/if}
</Stack>
<Dialog bind:open={about} title={`${at + 1} ${going.way.name}`}>
  {#each [['A title', going.way.title], ['An episode', going.way.inside], ['Good at', going.way.good], ['Bad at', going.way.bad]] as [name, says] (name)}<Stack gap="tight"><Text as="h3">{name}</Text><Text as="p" role="read" quiet>{says}</Text></Stack>{/each}
  {#snippet actions()}<Button label="Previous" onclick={() => turn(-1)} /><Button label="Next" onclick={() => turn(1)} />{/snippet}
</Dialog>
