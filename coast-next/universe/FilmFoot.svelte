<script lang="ts">
  import { Button, Dock, Scrubber, Stack, Surface, Text, screen } from '../../coastal';
  import { hours, longOf, type Title, type Verse } from './universe.svelte';
  let { verse }: { verse: Verse } = $props();
  const line = $derived(verse.line), title = $derived(verse.at && line.includes(verse.at) ? verse.at : verse.next), at = $derived(line.indexOf(title));
  // An hour of it is an hour on the line, so a long series is a long stretch.
  const before = $derived(line.map((_, i) => longOf(line.slice(0, i)))), length = $derived(longOf(line));
  const find = (hour: number): Title => line[Math.max(0, before.findLastIndex((from) => from <= hour))]!;
  const chapters = $derived(verse.parts.map(({ name, list }) => ({ title: name, at: before[line.indexOf(list[0]!)]! })));
  const part = $derived(verse.parts.find(({ list }) => list.includes(title))!);
  let moving: number | undefined = $state();
  $effect(() => { if (moving !== undefined) verse.at = find(moving); });
</script>

<Dock at="bottom" wide={!screen.phone}><Surface material="glass" shape="round" size="row" nest>
  <Stack across spread>
    {#if !screen.phone}<Button bare material="none" icon="skipBack" label="The one before" disabled={at < 1} onclick={() => (verse.at = line[at - 1])} />{/if}
    <Text>{part.name}</Text>
    <Stack spread><Scrubber label={verse.u.name} at={before[at]! + hours(title) / 2} {length} {chapters} bind:moving onseek={(hour) => (verse.at = find(hour))} /></Stack>
    <Text quiet counts>{Math.round(before[at]!)} of {Math.round(length)} h</Text>
    {#if !screen.phone}<Button bare material="none" icon="skip" label="The next one" disabled={at === line.length - 1} onclick={() => (verse.at = line[at + 1])} />{/if}
  </Stack>
</Surface></Dock>
