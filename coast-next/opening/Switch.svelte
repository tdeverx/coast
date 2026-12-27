<!--
  Only there to try things: which way is picked, and everything to go from one to the next without starting over.
  The two arrows are first, so they stay under the pointer however long the name is. The title that is open stays open, just as far in.
-->
<script lang="ts">
  import { Button, Cell, Dialog, Divider, Dock, Segmented, Stack, Text, screen } from '../../coastal';
  import type { Depth, Going } from './going.svelte';
  import { groups, ways } from './ways';
  let { going, up = false, shown = true, onto }: {
    going: Going;
    /** Something has the foot of the screen, like the player. */
    up?: boolean;
    shown?: boolean;
    /** Goes that far in, on what was open last. */
    onto: (depth: Depth) => void;
  } = $props();
  const at = $derived(ways.indexOf(going.way)), turn = (by: number) => void going.pick(ways[(at + by + ways.length) % ways.length]!);
  const name = $derived(`${at + 1} ${going.way.name}`);
  const depths = $derived<{ value: Depth; label: string; disabled?: boolean }[]>([{ value: 'home', label: 'Home' }, { value: 'title', label: 'Title' }, { value: 'episode', label: 'Episode', disabled: !going.deep }]);
  let about = $state(false);
  /** The arrows go from one to the next from anywhere, except where they move a slider, words or a menu. What is chosen between on this page can be pressed. */
  const key = (event: KeyboardEvent) => {
    const on = event.target instanceof Element ? event.target : undefined;
    if (!shown || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || on?.closest('input, textarea, [contenteditable], [role="slider"], [role="menu"]')) return;
    const does = { ArrowLeft: () => turn(-1), ArrowRight: () => turn(1), r: () => void going.pick(going.way) }[event.key];
    if (!does) return;
    event.preventDefault();
    event.stopPropagation();
    does();
  };
</script>

<svelte:window onkeydowncapture={key} />

{#snippet all()}
  {#if screen.phone}<Cell icon="info" label="About this one" onclick={() => (about = true)} />{/if}
  {#each groups as group (group)}
    <Divider />
    {#each ways.filter((way) => way.group === group) as way (way.id)}<Cell icon={way.icon} label={`${ways.indexOf(way) + 1} ${way.name}`} pressed={way === going.way} onclick={() => void going.pick(way)} />{/each}
  {/each}
{/snippet}

<Dock at={up ? 'top' : 'left'} wide {shown}>
  <Stack across>
    <Button bare icon="left" label="Previous way" onclick={() => turn(-1)} />
    <Button bare icon="right" label="Next way" onclick={() => turn(1)} />
    <Button bare icon="retry" label="Show it again" disabled={going.shows === 'home'} onclick={() => void going.pick(going.way)} />
    {#if !screen.phone}
      <Segmented label="How far in" options={depths} bind:value={() => going.shows, (depth) => onto(depth as Depth)} />
      <Button bare icon="info" label="About this one" opens="dialog" onclick={() => (about = true)} />
    {/if}
    <Button label={up && screen.phone ? String(at + 1) : name} hint={going.way.line} menu={all} />
  </Stack>
</Dock>
<Dialog bind:open={about} title={name}>
  {#each [['A title', going.way.title], ['An episode', going.way.inside], ['Good at', going.way.good], ['Bad at', going.way.bad]] as [name, says] (name)}<Stack gap="tight"><Text as="h3">{name}</Text><Text as="p" role="read" quiet>{says}</Text></Stack>{/each}
  {#snippet actions()}<Button label="Previous" onclick={() => turn(-1)} /><Button label="Next" onclick={() => turn(1)} />{/snippet}
</Dialog>
