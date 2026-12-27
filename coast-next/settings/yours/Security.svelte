<!-- How you get into Coast, what is asked for on top, and where you are signed in. What decides who gets in asks who you are first. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field, Media, Rows, Stack, Switch, Swap, Text } from '../../../coastal';
  import Code from '../Code.svelte';
  import type { Settings } from '../list.svelte';
  import Lines from '../Lines.svelte';
  import type { Mine } from '../mine.svelte';
  import { rules, type Security } from '../security.svelte';
  import picture from '../setup-code.svg';
  let { safe, mine, settings, onopen }: { safe: Security; mine: Mine; settings: Settings; onopen: (id: string) => void } = $props();

  let doing = $state<'password' | 'email' | 'app' | 'codes'>('password'), open = $state(false), warned = $state(false);
  let word = $state(''), again = $state(''), address = $state(''), asked = $state(false), step = $state<'scan' | 'type'>('scan'), codes = $state.raw<string[]>([]);
  const secret = 'K7QM 2VXR T4HN B6JP';
  const forget = () => { word = again = address = ''; asked = warned = false; step = 'scan'; codes = []; };
  const start = (what: typeof doing) => { doing = what; open = true; };
  /** Asks who this is, and then goes on with it. */
  const sure = (what: typeof doing) => safe.prove(() => { forget(); if (what === 'codes') codes = safe.fresh(); start(what); });
  const met = $derived(rules(word)), good = $derived(met.every(({ met }) => met) && word === again);
  const titles = $derived({ password: safe.password ? 'New password' : 'Set a password', email: 'Your email', app: 'Authenticator app', codes: 'Recovery codes' });
  const says = $derived({
    password: warned ? 'That device is signed out. Whoever used it knew your password.' : safe.password ? 'You stay signed in here. Everywhere else you sign in again, and every app loses its key.' : undefined,
    email: asked ? 'Type the code we sent, or open the link in it. Until then your old address stays.' : undefined,
    app: step === 'scan' ? 'Scan this with the app, or type the key into it.' : 'Now type what the app shows.',
    codes: 'Each one works once, if you lose your phone. Keep them somewhere safe: you only see them now.',
  });
  const send = () => {
    if (doing === 'password' && good) { safe.password = 'Since today'; safe.alone(); mine.tokens = []; open = false; }
    if (doing === 'email' && address.includes('@')) { if (safe.mail) asked = true; else { safe.email = address; open = false; } }
    if (doing === 'app' && step === 'scan') step = 'type';
  };
  const change = () => { safe.email = address; safe.confirmed = true; open = false; };
  /** The first second step brings recovery codes along, the last one takes them with it. */
  const stepped = (put: () => void) => { const had = safe.twice; put(); if (!had && safe.twice) { codes = safe.fresh(); start('codes'); } else safe.settle(); };
  const save = () => { const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([codes.join('\n')])), download: 'coast-recovery-codes.txt' }); link.click(); URL.revokeObjectURL(link.href); };
  // After a stranger was thrown out, here or in the hub.
  $effect(() => { if (safe.stolen) untrack(() => { safe.stolen = false; safe.prove(() => { forget(); warned = true; start('password'); }); }); });
  const notes = $derived(safe.notes(() => onopen('devices')));
  const last = 'Your only way in';
</script>

{#snippet choices()}
  <Cell icon="refresh" label="Move to another phone" onclick={() => sure('app')} />
  <Cell icon="trash" label="Turn off" danger onclick={() => safe.prove(() => stepped(() => { safe.app = false; }))} />
{/snippet}

<Stack>
  {#if notes.length}<Rows label="To look at" {notes} />{/if}
  <Cells title="Signing in" message={safe.mail ? undefined : 'This server sends no email, so nothing that needs it is here.'}>
    <Cell icon="mail" label="Email" value={safe.email || 'None'} opens onclick={() => sure('email')} />
    <Cell icon="key" label="Password" value={safe.password ?? 'None'} opens onclick={() => sure('password')} />
    <Cell icon="fingerprint" label="Passkeys" value={safe.passkeys.length ? String(safe.passkeys.length) : 'None'} opens onclick={() => onopen('passkeys')} />
    {#if safe.mail}<Cell icon="link" label="Email code or link" line={safe.byMail && safe.ways === 1 ? last : 'In place of a password'} disabled={!safe.reaches || (safe.byMail && safe.ways === 1)}><Switch bind:on={() => safe.byMail, (on) => safe.prove(() => { safe.byMail = on; })} /></Cell>{/if}
  </Cells>
  <Cells title="Second step" message={safe.password ? 'Asked for after your password. A passkey or an emailed code is enough by itself.' : 'Only a password needs one. You sign in without.'} disabled={!safe.password}>
    <Cell icon="phone" label="Authenticator app" value={safe.password && safe.app ? 'On' : 'Off'} opens={!safe.app} menu={safe.app ? choices : undefined} onclick={safe.app ? undefined : () => sure('app')} />
    {#if safe.mail}<Cell icon="mail" label="Emailed code"><Switch bind:on={() => safe.mailStep, (on) => safe.prove(() => stepped(() => { safe.mailStep = on; }))} /></Cell>{/if}
    <Swap id={safe.twice ? 'codes' : undefined} what={safe.twice || undefined}>{#snippet children()}<Cell icon="ticket" label="Recovery codes" value={`${safe.codes} left`} opens onclick={() => sure('codes')} />{/snippet}</Swap>
  </Cells>
  <Cells title="Signed in">
    <Cell icon="laptop" label="Devices" value={String(safe.active.length)} opens onclick={() => onopen('devices')} />
    <Cell icon="layers" label="Apps" value={settings.now.api ? String(mine.tokens.length || 'None') : 'Off'} opens onclick={() => onopen('apps')} />
  </Cells>
  {#if safe.mail}<Lines of="alerts" {settings} />{/if}
</Stack>

<Dialog bind:open title={titles[doing]} message={says[doing]} onsend={send} onclose={forget}>
  {#if doing === 'app'}
    <Swap id={step} what={step}>{#snippet children(step)}<Stack>
      {#if step === 'scan'}
        <Media size="card" shape="square" art={picture} name="The code to scan" />
        <Cells material="fill"><Cell icon="key" label="Key"><Field readonly value={secret} /></Cell></Cells>
      {:else}<Cells material="fill"><Code onright={() => { open = false; stepped(() => { safe.app = true; }); }} /></Cells>{/if}
    </Stack>{/snippet}</Swap>
  {:else if doing === 'codes'}
    <Text as="pre" role="body" counts>{codes.join('\n')}</Text>
  {:else}
    <Cells material="fill">
      {#if doing === 'password'}
        <Cell icon="key" label="New"><Field kind="password" required autocomplete="new-password" first state={word ? (met.every(({ met }) => met) ? 'good' : 'info') : 'info'} rules={met} bind:value={word} /></Cell>
        <Cell icon="check" label="Again"><Field kind="password" required autocomplete="new-password" state={again && again !== word ? 'wrong' : undefined} message={again && again !== word ? 'Not the same yet' : undefined} bind:value={again} /></Cell>
      {:else}
        <Cell icon="mail" label="New"><Field kind="email" required autocomplete="email" first placeholder={safe.email} readonly={asked} bind:value={address} /></Cell>
        <Swap id={asked ? 'code' : undefined} what={asked || undefined}>{#snippet children()}<Code onright={change} />{/snippet}</Swap>
      {/if}
    </Cells>
  {/if}
  {#snippet actions()}
    {#if doing === 'codes'}<Button icon="download" label="Save" onclick={save} /><Button tinted label="Done" onclick={() => (open = false)} />
    {:else}<Button label="Cancel" onclick={() => (open = false)} />{#if !asked && step === 'scan'}<Button tinted submit label={doing === 'app' ? 'Next' : doing === 'email' && safe.mail ? 'Send a code' : 'Save'} disabled={doing === 'password' ? !good : doing === 'email' && !address.includes('@')} />{/if}{/if}
  {/snippet}
</Dialog>
