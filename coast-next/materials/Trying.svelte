<!-- The two materials while someone picks them: a bit of everything made of them, over a picture. The choices go to the side of the page, and the pill, the search and the side itself change along. -->
<script lang="ts">
  import { Button, Cell, Cells, Picker, Segmented, Slider, Stack, Surface, Switch, Text } from '../../coastal';
  import { Studio, type Beside } from '../../coastal/studio';
  import Titled from '../card/Title.svelte';
  import { sample } from '../card/titles';
  import { from } from '../for-you/media';
  import type { Hub } from '../hub/sidebar.svelte';
  import Finishes from './Finishes.svelte';
  import { grounds } from './grounds';
  let { hub, onbeside, onclose }: {
    hub: Hub;
    onbeside: (beside: Beside | undefined) => void;
    onclose?: () => void;
  } = $props();
  let ground = $state(grounds[0]!.value), view = $state('all'), on = $state(true), much = $state(60), liked = $state(false);
  // They are here to be pressed and pulled at, not for what they do.
  const press = () => {};
  const art = $derived(grounds.find(({ value }) => value === ground)!.art);
  const [one, two, three] = from(8), cards = [{ ...sample('film', 'soon'), ...one, id: 'try-one' }, { ...sample('film'), ...two, id: 'try-two' }, { ...sample('film', 'coming'), ...three, id: 'try-three' }];
</script>

{#snippet options()}<Stack>
  <Cells title="Shown on"><Picker icon="image" label="Picture" options={grounds.map(({ value, label }) => ({ value, label }))} bind:value={() => ground, (to) => { ground = to as string; }} /></Cells>
  <Finishes settings={hub.settings} />
</Stack>{/snippet}
{#snippet more()}<Cell icon="play" label="Play from the start" onclick={press} /><Cell icon="plus" label="Save for later" onclick={press} /><Cell icon="share" label="Send to a friend" onclick={press} /><Cell icon="trash" label="Remove" danger onclick={press} />{/snippet}

<Studio id="material" title="Material" full {art} open={hub.open} {onbeside} {onclose} {options}>
  {#snippet children(small)}
    <Stack gap="gap">
      <Stack across gap="gap">{#each small ? cards.slice(0, 1) : cards as title (title.id)}<Titled {title} kind="film" />{/each}</Stack>
      <Stack across>
        <Button material="clear" icon="play" label="Play" onclick={press} /><Button material="clear" icon="info" label="Learn more" onclick={press} /><Button bare material="clear" icon="heart" label="Favourite" pressed={liked} onclick={() => { liked = !liked; }} /><Button tinted label="Join" onclick={press} /><Button bare icon="more" label="More" menu={more} />
      </Stack>
      <Segmented label="What to see" options={[{ value: 'all', label: 'Everything' }, { value: 'film', label: 'Films' }, { value: 'show', label: 'Shows' }]} bind:value={view} />
      <Surface material="glass" size="panel"><Stack><Text>Night Ferry</Text><Text role="small" quiet lines={2}>The night train makes a stop that is not on any map.</Text></Stack></Surface>
      <Cells label="Settings"><Cell icon="volume" label="Volume"><Slider bind:value={much} /></Cell><Cell icon="play" label="Autoplay" line="The next one starts by itself"><Switch bind:on /></Cell></Cells>
    </Stack>
  {/snippet}
</Studio>
