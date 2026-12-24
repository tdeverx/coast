<!-- One step of getting started, as in Coast: who you are, your server, and what comes along. -->
<script lang="ts">
  import { Button, Cell, Cells, Field, Picker, Stack } from '../../coastal';
  let shown = $state('Robin'), about = $state(''), server = $state('home'), address = $state('http://jellyfin.example'), found = $state<'busy' | 'good'>('good');
  let part = $state(40), failed = $state(true), linked = $state(true);
  const look = () => { found = 'busy'; setTimeout(() => (found = 'good'), 1600); };
  const onward = () => { part = part >= 100 ? 0 : part + 20; };
</script>

<Stack>
  <Cells title="Your profile">
    <Cell icon="userCheck" label="Display name"><Field bind:value={shown} note="Optional" /></Cell>
    <Cell icon="list" label="Bio"><Field kind="lines" bind:value={about} note="Optional" /></Cell>
    <Cell icon="image" label="Picture"><Field kind="file" accept="image/*" /></Cell>
  </Cells>
  <Cells title="Jellyfin" message="Coast plays from your own server, and keeps what you watch in step with it.">
    <Picker label="Server" bind:value={server} options={[{ value: 'home', label: 'Living room', icon: 'server', group: 'Found at home' }, { value: 'attic', label: 'Attic', icon: 'server' , group: 'Found at home' }, { value: 'other', label: 'Another one', icon: 'link', group: 'Somewhere else' }]} />
    <Cell icon="link" label="Address"><Field kind="url" bind:value={address} state={found} message={found === 'good' ? 'Jellyfin 10.11 answers' : undefined} ondone={look} /></Cell>
    <Cell icon="friends" label="Rowan" line={linked ? 'Connected' : 'Not connected'}><Button bare size="small" material="fill" danger={linked} icon={linked ? 'minus' : 'plus'} label={linked ? 'Disconnect' : 'Connect'} onclick={() => (linked = !linked)} /></Cell>
  </Cells>
  <Cells title="Coming along">
    <Cell icon="film" label="Watched films" value={part >= 100 ? 'Done' : `${part}%`} tone={part >= 100 ? 'success' : undefined} onclick={onward} />
    <Cell icon="star" label="Ratings" value="Waiting" />
    <Cell icon="list" label="Lists" tone={failed ? 'danger' : undefined} line={failed ? 'Didn’t come over' : undefined} value={failed ? undefined : 'Waiting'}>{#if failed}<Button size="small" material="fill" label="Try again" onclick={() => (failed = false)} />{/if}</Cell>
  </Cells>
</Stack>
