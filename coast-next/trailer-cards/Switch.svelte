<!-- Only there to try things: which way it grows, how long someone waits for it, and what happens to the words. -->
<script lang="ts">
  import { Button, Cell, Dialog, Dock, Segmented, Stack, Text, screen } from '../../coastal';
  import { patience, ways, type Growing } from './growing.svelte';
  let { growing, shown = true }: { growing: Growing; shown?: boolean } = $props();
  let about = $state(false);
</script>

{#snippet waits()}{#each patience as one (one.ms)}<Cell icon="clock" label={one.name} pressed={one === growing.after} onclick={() => (growing.after = one)} />{/each}{/snippet}
<Dock at="left" wide {shown}>
  <Stack across>
    <Segmented label="How it grows" options={ways.map(({ id, name }) => ({ value: id, label: name }))} bind:value={() => growing.way.id, (id) => { growing.shut(); growing.way = ways.find((way) => way.id === id)!; }} />
    {#if !screen.phone}
      <Button label={`After ${growing.after.name.toLowerCase()}`} menu={waits} />
      <Button icon="eye" label="Clear the picture" hint="Words and buttons step aside after 5 seconds" pressed={growing.clears} onclick={() => (growing.clears = !growing.clears)} />
      <Button bare icon="info" label="About this one" opens="dialog" onclick={() => (about = true)} />
    {/if}
  </Stack>
</Dock>
<Dialog bind:open={about} title={growing.way.name}>
  {#each [['What it does', growing.way.line], ['Good at', growing.way.good], ['Bad at', growing.way.bad]] as [name, says] (name)}<Stack gap="tight"><Text as="h3">{name}</Text><Text as="p" role="read" quiet>{says}</Text></Stack>{/each}
</Dialog>
