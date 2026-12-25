<!-- Who you are, how you sign in, who lives with you, and what else may use your account. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { Button, Cell, Cells, Dialog, Field, Picker, Stack } from 'coastal';
  import { apiScopeLabels, apiScopes } from '#lib/public-api.js';
  import type { UserSettings } from '#lib/server/db/schema.js';
  import { api, change } from '#lib/ui/client.js';
  import { createOperation } from '#lib/ui/operation.svelte.js';
  import { createResource } from '#lib/ui/resource.svelte.js';
  import { version } from '../../../../package.json';
  import { asker } from '../../ask.svelte';
  import { told } from '../../notes/told';
  import Lines from '../Lines.svelte';
  import { group } from '../list';
  import type { Yours } from '../yours.svelte';
  import { repository } from './credits';
  import Home from './Home.svelte';
  import Invited from './Invited.svelte';
  import { over } from './over.svelte';
  import { pictureOf } from './picture';
  import { does, rules, works, type Key } from './words';
  let { settings, user, managed, onopen }: {
    settings: Yours;
    user: { id: string; username: string; email: string | null; settings: UserSettings; role: string };
    /** A profile in someone's home, without an account of its own. */
    managed: boolean;
    onopen: (id: string) => void;
  } = $props();
  const about = $derived(user.settings.profile ?? {});

  /** An admin sends invites in Backstage. The ones here are what a member may send, and are part of having friends. */
  const can = $derived(page.data.capabilities), home = $derived(!managed && can?.homeProfiles === true), invites = $derived(!managed && can?.social === true && user.role !== 'admin');

  const rename = async (displayName: string) => {
    if (displayName.trim() === (about.displayName ?? '')) return;
    const send = () => change('profile', { action: 'display-name', displayName });
    try { await send(); } catch (cause) { told.failed('Your name', cause, send); }
  };
  let drawing = $state(false);
  const picture = async (file?: File) => {
    if (!file || drawing) return;
    drawing = true;
    // Coast takes the picture with the words round it, so those go along as they are.
    const send = async () => { const avatar = await pictureOf(file); await change('profile', { action: 'edit', displayName: about.displayName ?? '', bio: about.bio ?? '', avatar }); };
    try { await send(); } catch (cause) { told.failed('Your picture', cause, send); } finally { drawing = false; }
  };

  // Someone who signs in with another service has no password here, until an admin gives them one.
  let password = $state(false), asked = $state(false);
  const keys = createResource<Key[]>([]), working = $derived(works(keys.data)), apps = $derived(settings.of(group('apps').settings).length > 0), allowed = $derived(settings.value(group('apps').settings[0]!) === true);
  const load = () => keys.load((signal) => api<Key[]>('settings/tokens', undefined, 'GET', { signal }));
  onMount(() => {
    void api<{ hasLocalPassword?: boolean }>(`settings/sidebar?target=${encodeURIComponent('/settings/account?view=security')}`, undefined, 'GET').then(({ hasLocalPassword }) => { password = hasLocalPassword === true; asked = true; }, () => {});
    if (apps) void load();
    return keys.dispose;
  });
  let taking = $state('');
  const take = async ({ id, name }: Key) => {
    const send = async () => { await change(`settings/tokens/${id}`, {}, 'DELETE'); await load(); };
    taking = id;
    try { await send(); } catch (cause) { told.failed(`Your change to ${name}`, cause, send); } finally { taking = ''; }
  };

  let doing = $state<'password' | 'key'>('password'), open = $state(false), sending = createOperation();
  let now = $state(''), next = $state(''), again = $state(''), name = $state(''), days = $state('30'), may = $state<string[]>([]), made = $state('');
  const begin = (what: typeof doing) => { doing = what; forget(); may = ['catalogue:read']; days = '30'; open = true; };
  /** Nothing of a password or a key stays behind. */
  const forget = () => { now = next = again = name = made = ''; sending.error = ''; };
  const met = $derived(rules(next)), good = $derived(doing === 'password' ? !!now && met.every(({ met }) => met) && next === again : !!name.trim() && !!may.length);
  const ends = ['7', '30', '90', '365'].map((value) => ({ value, label: `${value} days` }));
  const send = () => {
    if (!good || made) return;
    void sending.run(async () => {
      if (doing === 'key') { made = (await api<{ token: string }>('settings/tokens', { name: name.trim(), scopes: $state.snapshot(may), days: Number(days) })).token; void load(); return; }
      await api('settings/password', { currentPassword: now, password: next });
      // Coast signed this device out too, so there is nothing here any more to go on with.
      location.assign('/login?passwordChanged=1');
    });
  };
</script>

{#snippet secret()}<Cell icon="key" label="Password" line={asked && !password ? 'You have none. An admin can give you one' : undefined} opens disabled={!password} onclick={() => begin('password')} />{/snippet}

<Stack>
  <Cells title="You">
    <Cell icon="user" art={about.avatar ?? undefined} label="Picture" busy={drawing}><Field kind="file" accept="image/png,image/jpeg,image/webp,image/gif" onfiles={(files) => void picture(files[0])} /></Cell>
    <Cell icon="user" label="Name"><Field length={60} autocomplete="nickname" placeholder={user.username} value={about.displayName ?? ''} ondone={(name) => void rename(name)} /></Cell>
    {#if !managed}
      <Cell icon="atSign" label="Username" value={user.username} />
      <Cell icon="mail" label="Email" value={user.email ?? 'None'} />
    {/if}
  </Cells>
  {#if settings.of(group('sign-in').settings).length}<Lines of="sign-in" {settings} first={secret} />
  {:else if password}<Cells title="Signing in">{@render secret()}</Cells>{/if}
</Stack>
{#if home || invites}<Stack>{#if home}<Home who={user.id} {onopen} />{/if}{#if invites}<Invited />{/if}</Stack>{/if}
<Stack>
  <Lines of="apps" {settings}>
    {#each working as one (one.id)}
      {#snippet menu()}<Cell icon="trash" label="Take its key" danger onclick={() => void take(one)} />{/snippet}
      <Cell icon="layers" label={one.name} line={does(one)} busy={taking === one.id} {menu} />
    {/each}
    {#if keys.error}<Cell icon="refresh" label="Try again" line="The apps did not load" busy={keys.busy} onclick={() => void load()} />{/if}
    <Cell icon="plus" label="Let an app in" opens disabled={!allowed} onclick={() => begin('key')} />
  </Lines>
  <Cells title="Start over">
    {#if over.has(user.id)}<Cell icon="undo" label="Bring back what you had" line="Only your settings" busy={over.busy} onclick={() => void over.back()} />
    {:else}<Cell icon="retry" label="Everything as it was at first" line="Only your settings" busy={over.busy} onclick={() => (asker.now = { title: 'Set everything back?', message: 'How Coast looks and plays, what joins your collection and how long notes stay go back to how they started. Who sees you, what you use, your accounts and all you watched, rated and kept stay. You can undo this until you leave.', yes: 'Set back', run: () => void over.start(user.id) })} />{/if}
  </Cells>
  <Cells title="About" message="Coast sends nothing about you to its makers.">
    <Cell icon="info" label="Coast" value={version} />
    <Cell icon="heart" label="Credits" opens onclick={() => onopen('credits')} />
    <Cell icon="file" label="Source and licence" href={repository} away />
  </Cells>
</Stack>

<Dialog bind:open busy={sending.busy} title={doing === 'password' ? 'New password' : 'Let an app in'} message={doing === 'password' ? 'You sign in again on every device, also here, and every app loses its key.' : made ? undefined : 'It gets a key to your account, for only what you pick.'} onsend={send} onclose={forget}>
  <Cells material="fill" disabled={sending.busy} state={sending.error ? 'wrong' : undefined} message={sending.error || undefined}>
    {#if doing === 'password'}
      <Cell icon="key" label="Now"><Field kind="password" required autocomplete="current-password" bind:value={now} /></Cell>
      <Cell icon="key" label="New"><Field kind="password" required autocomplete="new-password" length={128} state={next ? (met.every(({ met }) => met) ? 'good' : 'info') : 'info'} rules={met} bind:value={next} /></Cell>
      <Cell icon="check" label="Again"><Field kind="password" required autocomplete="new-password" length={128} state={again && again !== next ? 'wrong' : undefined} message={again && again !== next ? 'Not the same yet' : undefined} bind:value={again} /></Cell>
    {:else if made}
      <Cell icon="key" label="Key"><Field readonly value={made} state="info" message="You only see it now." /></Cell>
    {:else}
      <Cell icon="user" label="Name"><Field required length={60} autocomplete="off" bind:value={name} /></Cell>
      <Picker icon="shield" label="It may" options={apiScopes.map((value) => ({ value, label: apiScopeLabels[value] }))} all="Everything" empty="Nothing" bind:value={() => may, (value) => { may = value as string[]; }} />
      <Picker icon="clock" label="For" options={ends} bind:value={() => days, (value) => { days = value as string; }} />
    {/if}
  </Cells>
  {#snippet actions()}{#if made}<Button tinted label="Done" onclick={() => (open = false)} />{:else}<Button label="Cancel" disabled={sending.busy} onclick={() => (open = false)} /><Button tinted submit label={doing === 'password' ? 'Change' : 'Add'} disabled={!good} busy={sending.busy} />{/if}{/snippet}
</Dialog>
