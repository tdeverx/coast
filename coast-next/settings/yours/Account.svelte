<!-- Profile: who you are, who lives with you and whom you invite. Security: how you sign in, and what else may use your account. About: which Coast this is, and starting over. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Field, Picker, Stack } from '../../../coastal';
  import { apiScopeLabels, apiScopes } from '../../../src/lib/public-api';
  import { people as faces } from '../../hub/people';
  import { asker } from '../ask.svelte';
  import type { Settings } from '../list.svelte';
  import Lines from '../Lines.svelte';
  import { another, type Mine } from '../mine.svelte';
  import type { Running } from '../running.svelte';
  let { part, me, mine, running, settings, managed, onopen }: { /** Which of the three. */ part: string; me: string; mine: Mine; running: Running; settings: Settings; managed: boolean; onopen: (id: string) => void } = $props();
  const face = $derived(faces.find(({ id }) => id === me)!), about = $derived(mine.about[me] ?? {}), someone = $derived(running.people.one(me));
  const say = (what: { name?: string; username?: string; email?: string }) => { mine.about[me] = { ...about, ...what }; };
  /** The profiles in your home, which have no account of their own. */
  const home = $derived(running.people.all.filter(({ home }) => home?.of === someone?.name));
  const most = 3, left = $derived(most - mine.invites.filter(({ used }) => !used).length);
  let doing = $state<'password' | 'invite' | 'token' | 'link'>(), open = $state(false);
  let now = $state(''), next = $state(''), again = $state(''), name = $state(''), until = $state('30 days'), may = $state<string[]>([]), key = $state('');
  const start = (what: typeof doing) => { doing = what; now = next = again = name = key = ''; may = ['library:read', 'progress:read']; until = '30 days'; open = true; };
  const titles = { password: 'New password', invite: 'Invite someone', token: 'Let an app in', link: 'Add someone with an account' };
  const says = { password: 'You stay signed in here. Everywhere else you sign in again, and every app loses its key.', invite: undefined, token: undefined, link: 'They keep their account and join your home.' };
  const ends = ['7 days', '30 days', '90 days', '365 days'].map((value) => ({ value, label: value }));
  const good = $derived(doing === 'password' ? !!now && next.length >= 12 && next === again : doing === 'token' ? !!name.trim() && !!may.length : !!name.trim());
  const send = () => {
    if (!good || !doing) return;
    if (doing === 'token') { mine.tokens.push({ id: another('token'), name, may, until }); key = 'coast_7Hq2mVx9'; return; }
    if (doing === 'password') mine.tokens = [];
    if (doing === 'invite') mine.invites.push({ id: another('invite'), name, until });
    open = false;
  };
</script>

{#if part === 'profile'}<Stack>
  <Cells title="You">
    <Cell art={face.face} label="Picture"><Field kind="file" accept="image/*" placeholder="Choose" /></Cell>
    <Cell icon="user" label="Name"><Field required value={about.name ?? face.name} ondone={(name) => name.trim() && say({ name })} /></Cell>
    {#if !managed}
      <Cell icon="atSign" label="Username"><Field required value={about.username ?? me} ondone={(username) => username.trim() && say({ username })} /></Cell>
      <Cell icon="mail" label="Email"><Field kind="email" note="Optional" value={about.email ?? ''} ondone={(email) => say({ email })} /></Cell>
    {/if}
  </Cells>
  <Lines of="watching" {settings} {managed} />
</Stack>
{#if !managed}
  <Stack>
    <Cells title="Your home">
      {#each home as one (one.id)}<Cell art={one.face} label={one.name} opens onclick={() => onopen(one.id)} />{/each}
      <Cell icon="plus" label="Add someone" menu={add} />
    </Cells>
    <Cells title="Invites" message={left ? `You can invite ${left} more.` : 'An admin can give you more.'}>
      {#each mine.invites as one (one.id)}
        {#snippet menu()}
          {#if !one.used}<Cell icon="copy" label="Copy the link" onclick={() => navigator.clipboard?.writeText('https://coast.example/join/7hq2')} />{/if}
          <Cell icon="trash" label={one.used ? 'Take off the list' : 'Take it back'} danger={!one.used} onclick={() => { mine.invites = mine.invites.filter(({ id }) => id !== one.id); }} />
        {/snippet}
        <Cell icon={one.used ? 'userCheck' : 'mail'} label={one.name} value={one.used ?? (one.until && `Until ${one.until}`)} {menu} />
      {/each}
      {#if left}<Cell icon="plus" label="Invite someone" opens onclick={() => start('invite')} />{:else}<Cell icon="ticket" label="Ask for more" onclick={() => running.people.asked.push({ id: another('ask'), who: running.people.you, right: 'invites', value: '10', why: 'More invites' })} />{/if}
    </Cells>
  </Stack>
{/if}
{:else if part === 'security'}<Stack>
  <Cells title="Signing in">
    <Cell icon="key" label="Password" opens onclick={() => start('password')} />
    <Cell icon="logout" label="Sign out everywhere else" onclick={() => (asker.now = { title: 'Sign out everywhere else?', message: 'Every other device asks for your password again.', yes: 'Sign out', run: () => {} })} />
  </Cells>
  <Lines of="apps" {settings} {managed}>
    {#each mine.tokens as one (one.id)}
      {#snippet menu()}<Cell icon="trash" label="Take its key" danger onclick={() => { mine.tokens = mine.tokens.filter(({ id }) => id !== one.id); }} />{/snippet}
      <Cell icon="layers" label={one.name} line={`${one.may.length} of ${apiScopes.length} things, for ${one.until}`} disabled={!settings.now.api} {menu} />
    {/each}
    <Cell icon="plus" label="Let an app in" opens disabled={!settings.now.api} onclick={() => start('token')} />
  </Lines>
</Stack>{:else}<Stack>
  <Cells title="Start over"><Cell icon={settings.before ? 'undo' : 'retry'} label={settings.before ? 'Bring back what you had' : 'Everything as it was at first'} line="Only your settings" onclick={() => (settings.before ? settings.over() : (asker.now = { title: 'Set everything back?', message: 'All your settings go back to how they started. What you watched, rated and kept stays. You can undo this until you leave.', yes: 'Set back', run: settings.over }))} /></Cells>
  <Cells title="About" message="Coast sends nothing about you to its makers.">
    <Cell icon="info" label="Coast" value="0.1.0" />
    <Cell icon="heart" label="Credits" opens onclick={() => onopen('credits')} />
    <Cell icon="file" label="Source and licence" href="https://github.com/tdeverx/coast" away />
  </Cells>
</Stack>{/if}

{#snippet add()}
  <Cell icon="user" label="A new profile" line="Without an account" onclick={() => onopen('new')} />
  <Cell icon="link" label="Someone with an account" onclick={() => start('link')} />
{/snippet}

<Dialog bind:open title={doing ? titles[doing] : ''} message={doing && says[doing]} onsend={send}>
  <Cells material="fill">
    {#if doing === 'password'}
      <Cell icon="key" label="Now"><Field kind="password" required autocomplete="current-password" bind:value={now} /></Cell>
      <Cell icon="key" label="New"><Field kind="password" required autocomplete="new-password" rules={[{ label: '12 letters or more', met: next.length >= 12 }]} bind:value={next} /></Cell>
      <Cell icon="check" label="Again"><Field kind="password" required autocomplete="new-password" state={again && again !== next ? 'wrong' : undefined} message={again && again !== next ? 'Not the same yet' : undefined} bind:value={again} /></Cell>
    {:else if key}
      <Cell icon="key" label="Key"><Field readonly value={key} state="info" message="You only see it now." /></Cell>
    {:else}
      <Cell icon="user" label={doing === 'link' ? 'Username' : 'Name'}><Field required bind:value={name} /></Cell>
      {#if doing === 'token'}<Picker icon="shield" label="It may" options={apiScopes.map((value) => ({ value, label: apiScopeLabels[value] }))} all="Everything" empty="Nothing" bind:value={may} />{/if}
      {#if doing !== 'link'}<Picker icon="clock" label="For" options={ends} bind:value={until} />{/if}
    {/if}
  </Cells>
  {#snippet actions()}{#if key}<Button tinted label="Done" onclick={() => (open = false)} />{:else}<Button label="Cancel" onclick={() => (open = false)} /><Button tinted submit label={doing === 'password' ? 'Change' : doing === 'invite' ? 'Invite' : 'Add'} disabled={!good} />{/if}{/snippet}
</Dialog>
