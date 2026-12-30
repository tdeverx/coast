<!-- How you get into Coast, what is asked for on top, and where you are signed in. What decides who gets in asks who you are first. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field, Media, Picker, Rows, Stack, Switch, Swap, Text } from 'coastal';
  import Again from '../../Again.svelte';
  import { passwordRules } from '#lib/auth/passwords.js';
  import { api } from '#lib/ui/client.js';
  import { createOperation } from '#lib/ui/operation.svelte.js';
  import { group } from '../list';
  import type { Yours } from '../yours.svelte';
  import Code from './Code.svelte';
  import { keys } from './keys.svelte';
  import { only, password as dated, reaches } from './safe';
  import { safe } from './safety.svelte';
  let { who, settings, onopen }: { who: string; settings: Yours; onopen: (id: string) => void } = $props();
  onMount(() => { void safe.read(who); void keys.read(who); });
  const view = $derived(safe.view), apps = $derived(settings.of(group('apps').settings).length > 0), allowed = $derived(settings.now('api') === true);

  let doing = $state<'password' | 'email' | 'app' | 'codes'>('password'), open = $state(false), warned = $state(false), sending = createOperation();
  let word = $state(''), again = $state(''), address = $state(''), token = $state(''), scan = $state.raw<{ secret: string; picture: string }>(), typing = $state(false), codes = $state.raw<string[]>([]);
  const forget = () => { word = again = address = token = ''; scan = undefined; typing = warned = false; codes = []; sending.error = ''; };
  const start = (what: typeof doing) => { forget(); doing = what; open = true; };
  const met = $derived(passwordRules(word)), good = $derived(met.every(({ met }) => met) && word === again), right = $derived(/^[^\s@]+@[^\s@]+$/.test(address.trim()));
  const titles = $derived({ password: view?.password.has ? 'New password' : 'Set a password', email: 'Your email', app: 'Authenticator app', codes: 'Recovery codes' });
  const says = $derived({
    password: warned ? 'That device is signed out. Whoever used it knew your password.' : 'You stay signed in here. Everywhere else you sign in again, and every app loses its key.',
    email: token ? 'Type the code we sent, or open the link in it. Until then nothing changes.' : view?.mail ? undefined : 'This server sends no email, so this is only for whoever runs it.',
    app: typing ? 'Now type what the app shows.' : 'Scan this with the app, or type the key into it.',
    codes: 'Each one works once, if you lose your phone. Keep them somewhere safe: you only see them now.',
  });
  /** Says it in the dialog, unless ten minutes went by. Then it asks who this is, and starts over. */
  const does = (run: () => Promise<unknown>) => void sending.run(async () => { const what = doing; try { await run(); } catch (cause) { if (!safe.unproved(cause, () => begin(what))) throw cause; open = false; } });
  const send = () => {
    if (doing === 'password' && good) does(async () => { await safe.send('password', { password: word }); void keys.read(who); open = false; });
    if (doing === 'email' && !token && right) does(async () => { const answer = await safe.send('email', { email: address.trim() }); if (answer.token) token = answer.token; else open = false; });
    if (doing === 'app' && scan) typing = true;
  };
  const begin = (what: typeof doing) => {
    if (what === 'codes') return safe.does('codes', 'Your recovery codes', () => safe.send('codes'));
    if (what === 'app') return safe.does('app', 'The authenticator app', async () => { const made = await api<{ token: string; secret: string; picture: string }>('security/app', {}); start('app'); token = made.token; scan = made; });
    start(what);
  };
  const sure = (what: typeof doing) => safe.prove(() => begin(what));
  // The first second step brings recovery codes along, whichever it is. They are only here now, so they are shown at once.
  $effect(() => { const fresh = safe.codes; if (fresh) untrack(() => { start('codes'); codes = fresh; safe.codes = undefined; }); });
  // After a stranger was thrown out, here or in the hub.
  $effect(() => { if (safe.stolen && view) untrack(() => { safe.stolen = false; if (view.password.mustChange) safe.prove(() => { start('password'); warned = true; }); }); });
  const save = () => { const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([codes.join('\n')])), download: 'coast-recovery-codes.txt' }); link.click(); URL.revokeObjectURL(link.href); };
  const turn = (line: string, what: string, body: object) => safe.sure(line, what, () => safe.send('switches', body));
  const last = 'Your only way in', notes = $derived(safe.notes(() => onopen('devices')));
</script>

{#snippet choices()}
  <Cell icon="refresh" label="Move to another phone" onclick={() => sure('app')} />
  <Cell icon="trash" label="Turn off" danger onclick={() => safe.sure('app', 'The authenticator app', () => safe.send('app/remove'))} />
{/snippet}
{#snippet mailed()}
  {#if view?.mail && !view.confirmed}<Cell icon="check" label="Confirm it" onclick={() => safe.prove(() => { start('email'); address = view.email ?? ''; send(); })} />{/if}
  <Cell icon="refresh" label="Change it" onclick={() => sure('email')} />
  <Cell icon="trash" label="Take it off" danger disabled={!!view && only(view, 'byMail')} onclick={() => safe.sure('email', 'Your email', () => safe.send('email', { email: '' }))} />
{/snippet}

<Stack>
  {#if !view}<Cells label="Security" state={safe.failed ? 'wrong' : undefined} message={safe.failed || undefined}>
    {#if safe.failed}<Again onretry={() => void safe.read()} />{:else}<Cell icon="shield" label="Looking" busy />{/if}
  </Cells>
  {:else}
    {#if notes.length}<Rows label="To look at" {notes} />{/if}
    <Cells title="Signing in" message={view.mail ? undefined : 'This server sends no email, so nothing that needs it is here.'}>
      <Cell icon="mail" label="Email" line={view.mail && view.email && !view.confirmed ? 'Not confirmed yet' : undefined} value={view.email ?? 'None'} busy={safe.busy === 'email'} opens={!view.email} menu={view.email ? mailed : undefined} onclick={view.email ? undefined : () => sure('email')} />
      <Cell icon="key" label="Password" line={view.password.mustChange ? 'Someone else knows it' : undefined} tone={view.password.mustChange ? 'warning' : undefined} value={dated(view)} opens onclick={() => sure('password')} />
      {#if view.passkeysWork || view.passkeys.length}<Cell icon="fingerprint" label="Passkeys" value={view.passkeys.length ? String(view.passkeys.length) : 'None'} opens onclick={() => onopen('passkeys')} />{/if}
      {#if view.mail}<Cell icon="link" label="Email code or link" line={only(view, 'byMail') ? last : reaches(view) ? 'In place of a password' : 'Confirm your email first'} busy={safe.busy === 'byMail'} disabled={!reaches(view) || only(view, 'byMail')}><Switch label="Email code or link" bind:on={() => view.byMail, (byMail) => turn('byMail', 'Email code or link', { byMail })} /></Cell>{/if}
    </Cells>
    <Cells title="Second step" message={view.password.has ? 'Asked for after your password. A passkey or an emailed code is enough by itself.' : 'Only a password needs one. You sign in without.'} disabled={!view.password.has}>
      <Cell icon="phone" label="Authenticator app" value={view.password.has && view.app ? 'On' : 'Off'} busy={safe.busy === 'app'} opens={!view.app} menu={view.app ? choices : undefined} onclick={view.app ? undefined : () => sure('app')} />
      {#if view.mail}<Cell icon="mail" label="Emailed code" busy={safe.busy === 'mailStep'} disabled={!view.password.has || !reaches(view)}><Switch label="Emailed code" bind:on={() => view.mailStep, (mailStep) => turn('mailStep', 'Emailed code', { mailStep })} /></Cell>{/if}
      <Swap id={view.twice ? 'codes' : undefined} what={view.twice || undefined}>{#snippet children()}<Cell icon="ticket" label="Recovery codes" value={`${view.codes} left`} busy={safe.busy === 'codes'} opens onclick={() => sure('codes')} />{/snippet}</Swap>
    </Cells>
    <Cells title="Signed in">
      <Cell icon="laptop" label="Devices" value={String(view.devices.filter(({ live }) => live).length)} opens onclick={() => onopen('devices')} />
      {#if apps}<Cell icon="layers" label="Apps" value={allowed ? (keys.ready ? String(keys.working.length || 'None') : undefined) : 'Off'} opens onclick={() => onopen('apps')} />{/if}
    </Cells>
    {#if view.mail}<Cells title="New devices"><Picker icon="bell" label="Tell me" options={[{ value: 'both', label: 'Here and by email' }, { value: 'here', label: 'Only here' }]} disabled={!reaches(view)} busy={safe.busy === 'alerts'} bind:value={() => (view.alerts && reaches(view) ? 'both' : 'here'), (to) => { if ((to === 'both') !== view.alerts) turn('alerts', 'New devices', { alerts: to === 'both' }); }} /></Cells>{/if}
  {/if}
</Stack>

<Dialog bind:open busy={sending.busy} title={titles[doing]} message={says[doing]} onsend={send} onclose={forget}>
  {#if doing === 'app'}
    <Swap id={typing ? 'type' : 'scan'} what={typing}>{#snippet children(typing)}<Stack>
      {#if typing}<Code send={async (code) => { await safe.send('app/confirm', { token, code }); if (doing === 'app') open = false; }} />
      {:else}
        <Media size="card" shape="square" art={scan?.picture} name="The code to scan" />
        <Cells material="fill"><Cell icon="key" label="Key"><Field readonly value={scan?.secret.replace(/(.{4})(?=.)/g, '$1 ')} /></Cell></Cells>
      {/if}
    </Stack>{/snippet}</Swap>
  {:else if doing === 'codes'}<Text as="pre" role="body" counts>{codes.join('\n')}</Text>
  {:else}<Stack>
    <Cells material="fill" disabled={sending.busy} state={sending.error ? 'wrong' : undefined} message={sending.error || undefined}>
      {#if doing === 'password'}
        <Cell icon="key" label="New"><Field kind="password" required autocomplete="new-password" length={128} first state={word && good ? 'good' : 'info'} rules={met} bind:value={word} /></Cell>
        <Cell icon="check" label="Again"><Field kind="password" required autocomplete="new-password" length={128} state={again && again !== word ? 'wrong' : undefined} message={again && again !== word ? 'Not the same yet' : undefined} bind:value={again} /></Cell>
      {:else}
        <Cell icon="mail" label="New"><Field kind="email" required autocomplete="email" length={254} first placeholder={view?.email ?? 'you@example.com'} readonly={!!token} bind:value={address} /></Cell>
      {/if}
    </Cells>
    {#if doing === 'email'}<Swap id={token ? 'code' : undefined} what={token || undefined}>{#snippet children(token)}<Code send={async (code) => { await safe.send('email/confirm', { token, code }); open = false; }} />{/snippet}</Swap>{/if}
  </Stack>{/if}
  {#snippet actions()}
    {#if doing === 'codes'}<Button icon="download" label="Save" onclick={save} /><Button tinted label="Done" onclick={() => (open = false)} />
    {:else}<Button label="Cancel" disabled={sending.busy} onclick={() => (open = false)} />{#if doing === 'app' ? !typing : !token}<Button tinted submit label={doing === 'app' ? 'Next' : doing === 'email' && view?.mail ? 'Send a code' : 'Save'} busy={sending.busy} disabled={doing === 'password' ? !good : doing === 'email' && !right} />{/if}{/if}
  {/snippet}
</Dialog>
