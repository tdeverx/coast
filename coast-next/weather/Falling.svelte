<!-- For You with the panel to pick what falls over it. Whether it falls and how much is what the sidebar says under Settings. Which of the two has no setting yet. -->
<script lang="ts">
  import { Dock, Segmented, screen, type WeatherKind } from '../../coastal';
  import ForYou from '../for-you/ForYou.svelte';
  import { review } from '../for-you/review/state.svelte';
  import type { Hub } from '../hub/sidebar.svelte';
  const choices = [{ value: 'snow', label: 'Snow' }, { value: 'rain', label: 'Rain' }, { value: 'none', label: 'None' }];
  const now = (hub: Hub) => (hub.settings.now.weather ? review.falls : 'none');
  const pick = (hub: Hub, value: string) => { hub.settings.now.weather = value !== 'none'; if (value !== 'none') review.falls = value as WeatherKind; };
</script>

<ForYou>
  {#snippet panel(hub)}<Dock at="left" above={screen.phone}><Segmented label="What falls" options={choices} bind:value={() => now(hub), (value) => pick(hub, value)} /></Dock>{/snippet}
</ForYou>
