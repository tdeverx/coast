<!-- An account made by hand. Whoever makes it hands over the username and the password. -->
<script lang="ts">
  import { Button, Cell, Cells, Field, Picker, Section, Stack } from 'coastal';
  import { ApiError, message } from '#lib/ui/client.js';
  import { page } from '$app/state';
  import { told } from '../notes/told';
  import { met, passwordRules, usernameRules } from './joining';
  import type { Joining } from './joined.svelte';
  let { joining, ondone }: { joining: Joining; /** It is there, under this ID. */ ondone: (id: string) => void } = $props();
  let username = $state(''), password = $state(''), email = $state(''), role: 'admin' | 'user' = $state('user'), busy = $state(false), wrong = $state(''), taken = $state('');
  /** Only the owner makes an admin. */
  const owner = $derived(!!(page.data.user as { owner?: boolean } | null | undefined)?.owner);
  const names = $derived(usernameRules(username)), words = $derived(passwordRules(password)), gone = $derived(!!taken && taken === username.trim().toLowerCase());
  const good = $derived(met(names) && met(words) && !gone);
  const make = async () => {
    if (!good || busy) return;
    busy = true; wrong = '';
    try {
      const made = await joining.makeAccount({ username: username.trim(), password, email: email.trim() || undefined, role });
      told.say({ icon: 'userCheck', tone: 'success', title: `${made.username} has an account`, line: 'Hand over the username and password' });
      ondone(made.id);
    } catch (cause) { if (cause instanceof ApiError && cause.status === 409) taken = username.trim().toLowerCase(); wrong = message(cause); } finally { busy = false; }
  };
</script>

<Section title="Make an account" list>
  <Stack onsend={make}>
    <Cells label="Make an account" disabled={busy} message={wrong || 'You hand over the username and password yourself.'} state={wrong ? 'wrong' : undefined}>
      <Cell icon="atSign" label="Username"><Field required length={32} autocomplete="off" state={gone ? 'wrong' : username && met(names) ? 'good' : 'info'} message={gone ? 'Already taken' : undefined} rules={names} bind:value={username} /></Cell>
      <Cell icon="key" label="Password"><Field kind="password" required length={128} autocomplete="new-password" state={password && met(words) ? 'good' : 'info'} rules={words} bind:value={password} /></Cell>
      <Cell icon="mail" label="Email"><Field kind="email" note="Optional" length={254} autocomplete="off" bind:value={email} /></Cell>
      <Picker icon="shield" label="Role" line={owner ? undefined : 'Only the owner makes an admin'} options={[{ value: 'user', label: 'Member' }, { value: 'admin', label: 'Admin', disabled: !owner }]} bind:value={() => role as string, (to) => { role = to as 'admin' | 'user'; }} />
    </Cells>
    <Button tinted submit wide label="Make account" {busy} disabled={!good} />
  </Stack>
</Section>
