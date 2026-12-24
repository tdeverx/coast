<!-- For You with rain or snow over it. Whether it falls and how much is what the sidebar says under Settings. Which of the two has no setting yet, so the panel here picks it. -->
<script lang="ts">
  import { Dock, Segmented, Surface, Weather, screen, type WeatherKind } from '../../coastal';
  import ForYou from '../for-you/ForYou.svelte';
  import type { Hub } from '../hub/sidebar.svelte';
  let kind = $state<WeatherKind>('snow');
  const choices = [{ value: 'snow', label: 'Snow' }, { value: 'rain', label: 'Rain' }, { value: 'none', label: 'None' }];
  const now = (hub: Hub) => (hub.settings.now.weather ? kind : 'none');
  const pick = (hub: Hub, value: string) => { hub.settings.now.weather = value !== 'none'; if (value !== 'none') kind = value as WeatherKind; };
</script>

<ForYou>
  {#snippet weather(hub, film)}<Weather {kind} strength={hub.settings.now.strength as number} shown={!!hub.settings.now.weather && !film} />{/snippet}
  {#snippet panel(hub)}<Dock at="left" above={screen.phone}><Segmented label="What falls" options={choices} bind:value={() => now(hub), (value) => pick(hub, value)} /></Dock>{/snippet}
</ForYou>
