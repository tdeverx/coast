<!-- The owner's choices for the one fixed top, in the same side as the conversation. -->
<script lang="ts">
  import { Cell, Cells, Field, Segmented, Stack, Switch } from 'coastal';
  import { picturesOf } from '../pictures';
  import type { Editing } from './edit.svelte';
  let { editing, friends }: {
    editing: Editing;
    /** Whether they have friends in Coast at all. */
    friends: boolean;
  } = $props();
  const look = $derived(editing.look);
  const behind = $derived(editing.owner.favourites);
</script>

{#snippet pictures()}
  {#each behind as picture (picture.id)}
    <Cell art={picturesOf(picture, true)[0]} label={picture.title} pressed={picture.id === look.picture?.id} onclick={() => editing.set({ picture })} />
  {/each}
{/snippet}
<Stack>
  <Segmented label="Behind your name" options={[{ value: 'picture', label: 'A picture' }, { value: 'wall', label: 'Your posters' }, { value: 'glow', label: 'A colour' }]}
    bind:value={() => look.as, to => editing.set({ as: to as typeof look.as })} />
  <Cells label="What it says">
    {#if look.as !== 'wall' && behind.length}
      <Cell icon="image" label={look.as === 'glow' ? 'The colour of' : 'Picture'} value={look.picture?.title} menu={pictures} />
    {/if}
    <Cell icon="user" label="About you">
      <Field kind="lines" value={look.story} ondone={story => editing.set({ story })} length={120} name="about" />
    </Cell>
  </Cells>
  <Cells label="Under your name">
    <Cell icon="calendar" label="How long you are here"><Switch label="How long you are here" bind:on={() => look.since, since => editing.set({ since })} /></Cell>
    {#if friends}
      <Cell icon="friends" label="How many friends"><Switch label="How many friends" bind:on={() => look.friends, friends => editing.set({ friends })} /></Cell>
      <Cell icon="play" label="What you are on right now"><Switch label="What you are on right now" bind:on={() => look.now, now => editing.set({ now })} /></Cell>
    {/if}
  </Cells>
</Stack>
