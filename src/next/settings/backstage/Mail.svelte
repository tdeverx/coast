<!-- The mail server Coast sends its letters through. It only counts once a letter got through, so what is kept is known to work. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { Button, Cell, Cells, Field, Picker, Stack } from 'coastal';
  import Again from '../../Again.svelte';
  import { api, message } from '#lib/ui/client.js';
  import { createOperation } from '#lib/ui/operation.svelte.js';
  import { asker } from '../../ask.svelte';
  import { told } from '../../notes/told';
  import { bodyOf, good, keeps, secured, securities, written, type Mail, type Post } from './mail';
  let mail = $state.raw<Mail>(), failed = $state(''), post = $state<Post>(written(null)), sending = createOperation(), leaving = $state(false);
  const you = () => (page.data.user as { email?: string | null } | undefined)?.email ?? '';
  const take = (now: Mail) => { mail = now; post = written(now.settings, you()); };
  const read = async () => { failed = ''; try { take(await api<Mail>('admin/mail', undefined, 'GET')); } catch (cause) { failed = message(cause); } };
  onMount(() => { void read(); });
  const settings = $derived(mail?.settings ?? null), ready = $derived(!!mail?.address && good(post, settings));
  const send = () => { if (ready) void sending.run(async () => { const { to } = post; take(await api<Mail>('admin/mail', bodyOf($state.snapshot(post)))); told.say({ icon: 'check', tone: 'success', title: 'Coast can send email', line: `A letter is on its way to ${to.trim()}` }); }); };
  const leave = () => { asker.now = { title: 'Stop sending email?', message: 'Nobody can sign in with an emailed code or link any more, and nobody hears of new devices by email. Whoever has no password and no passkey can’t sign in until you turn it on again.', yes: 'Stop', danger: true, run: async () => {
    leaving = true;
    try { await api('admin/mail', undefined, 'DELETE'); await read(); } catch (cause) { told.failed('The mail server', cause); } finally { leaving = false; }
  } }; };
</script>

<Stack onsend={send}>
  {#if !mail}<Cells label="Mail server" state={failed ? 'wrong' : undefined} message={failed || undefined}>{#if failed}<Again what="Your mail server" onretry={() => void read()} />{:else}<Cell icon="mail" label="Looking" busy />{/if}</Cells>
  {:else}
    <Cells label="Mail server" disabled={sending.busy || !mail.address} state={sending.error || !mail.address ? 'wrong' : undefined} message={sending.error || (mail.address ? undefined : 'Set ORIGIN to the address people open Coast at first. Letters carry links to it.')}>
      <Cell icon="globe" label="Address"><Field required length={253} autocomplete="off" placeholder="smtp.example.com" bind:value={post.host} /></Cell>
      <Picker icon="shield" label="Keeps it private" options={securities} bind:value={() => post.security, (to) => { post = secured(post, to as Post['security']); }} />
      <Cell icon="lowercase" label="Port"><Field kind="number" required min={1} max={65535} bind:value={post.port} /></Cell>
      <Cell icon="atSign" label="Username"><Field placeholder="Optional" length={254} autocomplete="off" bind:value={post.username} /></Cell>
      <Cell icon="key" label="Password"><Field kind="password" autocomplete="off" placeholder={keeps(post, settings) ? 'Kept, type a new one' : post.username.trim() ? undefined : 'Optional'} bind:value={post.password} /></Cell>
      <Cell icon="mail" label="Sends from"><Field kind="email" required length={254} autocomplete="off" bind:value={post.from} /></Cell>
    </Cells>
    <Cells title="Try it" disabled={sending.busy || !mail.address}><Cell icon="send" label="Send a letter to"><Field kind="email" required length={254} autocomplete="off" bind:value={post.to} /></Cell></Cells>
    <Button tinted submit wide label={settings ? 'Try and save' : 'Try and connect'} busy={sending.busy} disabled={!ready} />
  {/if}
</Stack>
{#if settings}<Stack>
  <Cells title="Now"><Cell icon="checkCircle" tone="success" label="Coast can send email" /><Cell icon="close" label="Stop sending email" danger busy={leaving} onclick={leave} /></Cells>
</Stack>{/if}
