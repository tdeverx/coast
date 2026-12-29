<!-- For You with the season effects, one at a time, and a panel to pick which. Weather is what a date builds on. Nothing in the app uses this page. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Dock, Fireworks, Segmented, Stack, screen, theme, untouched, type WeatherKind } from '../../coastal';
  import ForYou from '../for-you/ForYou.svelte';
  import { review } from '../for-you/review/state.svelte';
  import type { Hub } from '../hub/sidebar.svelte';
  const choices = [{ value: 'new-year', label: 'New Year' }, { value: 'snow', label: 'Snow' }, { value: 'rain', label: 'Rain' }, { value: 'none', label: 'None' }];
  const surfaces = [{ value: 'glass', label: 'Glass' }, { value: 'plain', label: 'Plain' }];
  let picked = $state('new-year'), surface = $state('glass');
  $effect(() => {
    const finish = { ...untouched, kind: surface as 'glass' | 'plain' };
    untrack(() => { theme.primary = theme.secondary = theme.controls = finish; });
  });
  review.rate = false;
  const pick = (hub: Hub, to: string) => { picked = to; hub.settings.now.weather = to === 'snow' || to === 'rain'; if (hub.settings.now.weather) review.falls = to as WeatherKind; };
</script>

<ForYou>
  {#snippet effects(shown, strength)}<Fireworks shown={shown && picked === 'new-year'} {strength} />{/snippet}
  {#snippet panel(hub)}<Dock at="left" wide above={screen.phone}><Stack across="wrap"><Segmented label="Season effect" options={choices} bind:value={() => picked, (to) => pick(hub, to)} /><Segmented label="Made of" options={surfaces} bind:value={surface} /></Stack></Dock>{/snippet}
</ForYou>
