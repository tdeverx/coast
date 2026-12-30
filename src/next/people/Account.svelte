<!-- An account made by hand. Whoever makes it hands over the username and the password. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Field, Picker, Stack } from 'coastal';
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
  $effect(() => untrack(() => void joining.groups.load()));
  const groups = $derived(joining.groups.data ?? []);
  /** Nothing until it is said. An admin is in none. */
  let group = $state<string>();
  const unsaid = $derived(role === 'user' && groups.length > 0 && group === undefined);
  const good = $derived(!unsaid && met(names) && met(words) && !gone);
  const make = async () => {
    if (!good || busy) return;
    busy = true; wrong = '';
    try {
      const made = await joining.makeAccount({ username: username.trim(), password, email: email.trim() || undefined, role });
      if (role === 'user' && group) await joining.into(made.id, group).catch((cause) => told.failed(`The group of ${made.username}`, cause));
      told.say({ icon: 'userCheck', tone: 'success', title: `${made.username} has an account`, line: 'Hand over the username and password' });
      ondone(made.id);
    } catch (cause) { if (cause instanceof ApiError && cause.status === 409) taken = username.trim().toLowerCase(); wrong = message(cause); } finally { busy = false; }
  };
</script>

<Stack onsend={make}>
    <Cells label="Make an account" disabled={busy} message={wrong || 'You hand over the username and password yourself.'} state={wrong ? 'wrong' : undefined}>
      <Cell icon="atSign" label="Username"><Field required length={32} autocomplete="off" state={gone ? 'wrong' : username && met(names) ? 'good' : 'info'} message={gone ? 'Already taken' : undefined} rules={names} bind:value={username} /></Cell>
      <Cell icon="key" label="Password"><Field kind="password" required length={128} autocomplete="new-password" state={password && met(words) ? 'good' : 'info'} rules={words} bind:value={password} /></Cell>
      <Cell icon="mail" label="Email"><Field kind="email" placeholder="Optional" length={254} autocomplete="off" bind:value={email} /></Cell>
      <Picker icon="shield" label="Role" line={owner ? undefined : 'Only the owner makes an admin'} long options={[{ value: 'user', label: 'Member' }, { value: 'admin', label: 'Admin', disabled: !owner }]} bind:value={() => role as string, (to) => { role = to as 'admin' | 'user'; }} />
      {#if groups.length && role === 'user'}<Picker icon="friends" label="Group" options={[{ value: '', label: 'No group' }, ...groups.map(({ id, name }) => ({ value: id, label: name }))]} empty={unsaid ? 'Choose' : 'No group'} bind:value={() => group, (to) => { group = to as string; }} />{/if}
    </Cells>
    <Button tinted submit wide label="Make account" {busy} disabled={!good} />
  </Stack>
