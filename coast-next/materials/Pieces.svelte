<!-- A bit of everything in the app, to see a theme on. It is there to be pressed and pulled at, not for what it does. -->
<script lang="ts">
  import { Button, Cell, Cells, Segmented, Slider, Stack, Surface, Switch, Text } from '../../coastal';
  import Titled from '../card/Title.svelte';
  import { sample } from '../card/titles';
  import { from } from '../for-you/media';
  let { small = false, low = false }: { /** Only the few there is room for. */ small?: boolean; /** Something else stands under it. */ low?: boolean } = $props();
  let view = $state('all'), on = $state(true), much = $state(60), liked = $state(false);
  const press = () => {};
  const [one, two, three] = from(8), cards = [{ ...sample('film', 'soon'), ...one, id: 'try-one' }, { ...sample('film'), ...two, id: 'try-two' }, { ...sample('film', 'coming'), ...three, id: 'try-three' }];
</script>

{#snippet more()}<Cell icon="play" label="Play from the start" onclick={press} /><Cell icon="plus" label="Save for later" onclick={press} /><Cell icon="share" label="Send to a friend" onclick={press} /><Cell icon="trash" label="Remove" danger onclick={press} />{/snippet}

<Stack gap="gap">
  <Stack across gap="gap">{#each small ? cards.slice(0, 1) : cards as title (title.id)}<Titled {title} kind="film" />{/each}</Stack>
  <Stack across>
    <Button material="clear" icon="play" label="Play" onclick={press} />{#if !small}<Button material="clear" icon="info" label="Learn more" onclick={press} />{/if}<Button bare material="clear" icon="heart" label="Favourite" pressed={liked} onclick={() => { liked = !liked; }} /><Button tinted label="Join" onclick={press} /><Button bare icon="more" label="More" menu={more} />
  </Stack>
  <Segmented label="What to see" options={[{ value: 'all', label: 'Everything' }, { value: 'film', label: 'Films' }, { value: 'show', label: 'Shows' }]} bind:value={view} />
  {#if !small && !low}<Surface material="glass" size="panel"><Stack><Text>Night Ferry</Text><Text role="small" quiet lines={2}>The night train makes a stop that is not on any map.</Text></Stack></Surface>{/if}
  <Cells label="Settings"><Cell icon="volume" label="Volume"><Slider bind:value={much} /></Cell><Cell icon="play" label="Autoplay" line="The next one starts by itself"><Switch bind:on /></Cell></Cells>
</Stack>
