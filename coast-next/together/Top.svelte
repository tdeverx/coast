<!-- How the top of your page looks, in the sidebar. It is yours to set and stays as you set it: nothing on it takes turns. -->
<script lang="ts">
  import { Cell, Cells, Field, Segmented, Stack, Switch } from '../../coastal';
  import { behindOf, pictureOf, someone } from './data';
  import { useCompany } from './state.svelte';
  const company = useCompany(), { look } = company, you = someone(), behind = behindOf(you);
</script>

{#snippet pictures()}{#each behind as title, i (title.id)}<Cell art={pictureOf(title)} label={title.name} pressed={look.art === i} onclick={() => (look.art = i)} />{/each}{/snippet}
<Stack>
  <Segmented label="Behind your name" options={[{ value: 'picture', label: 'A picture' }, { value: 'wall', label: 'Your posters' }, { value: 'glow', label: 'A colour' }]} bind:value={() => look.as, (to) => { look.as = to as typeof look.as; }} />
  <Cells label="What it says">
    {#if look.as !== 'wall'}<Cell icon="image" label={look.as === 'glow' ? 'The colour of' : 'Picture'} value={behind[look.art % behind.length]!.name} menu={pictures} />{/if}
    <Cell icon="user" label="About you"><Field kind="lines" bind:value={look.story} placeholder={you.story} length={120} name="about" /></Cell>
  </Cells>
  <Cells label="Under your name">
    <Cell icon="calendar" label="How long you are here"><Switch label="How long you are here" bind:on={look.since} /></Cell>
    <Cell icon="friends" label="How many friends"><Switch label="How many friends" bind:on={look.friends} /></Cell>
    <Cell icon="play" label="What you are on right now"><Switch label="What you are on right now" bind:on={look.now} /></Cell>
  </Cells>
</Stack>
