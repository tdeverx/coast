<!-- A part of the settings, as in Coast: every kind of line in one form, and a way back to the default. -->
<script lang="ts">
  import { Button, Cell, Cells, Field, Picker, Slider, Stack, Switch } from '../../coastal';
  let quality = $state('auto'), speed = $state(20), skip = $state(true), days = $state('30'), start = $state(true), host = $state(''), saving = $state(false);
  function send() { saving = true; setTimeout(() => (saving = false), 1600); }
</script>

{#snippet more()}
  <Cell label="Host name"><Field bind:value={host} required placeholder="coast.example" /></Cell>
  <Cell label="Trust the proxy"><Switch on /></Cell>
{/snippet}

<Stack onsend={send}>
  <Cells title="Playback" disabled={saving}>
    <Picker icon="hd" label="Quality" bind:value={quality} onreset={quality === 'auto' ? undefined : () => (quality = 'auto')} options={[{ value: 'auto', label: 'Automatic' }, { value: '4k', label: '4K', group: 'Always' }, { value: 'full', label: 'Full HD', group: 'Always' }]} />
    <Cell icon="download" label="At most" value={`${speed} Mbps`} onreset={speed === 20 ? undefined : () => (speed = 20)}><Slider bind:value={speed} min={5} max={80} step={5} says={(v) => `${v} megabits`} /></Cell>
    <Cell icon="forward" label="Skip the intro" onreset={skip ? undefined : () => (skip = true)}><Switch bind:on={skip} /></Cell>
  </Cells>
  <Cells title="Signing in" disabled={saving} message="Changing this signs everyone out once.">
    <Cell icon="user" label="Skip the profile picker" long line="Opens your profile straight away when it’s the only one in your home."><Switch bind:on={start} /></Cell>
    <Cell icon="clock" label="Stay signed in" onreset={days === '30' ? undefined : () => (days = '30')}><Field kind="number" bind:value={days} min={1} max={365} required note="days" /></Cell>
    <Cell icon="key" label="Password" opens onclick={() => {}} />
    <Cell icon="settings05" label="Advanced" details={more} />
  </Cells>
  <Stack across>
    <Button danger icon="logout" label="Log out" onclick={() => {}} />
    <Button submit wide tinted icon="save" label="Save" busy={saving} />
  </Stack>
</Stack>
