<!-- The invites you sent, and how many you have left. One group of your profile, under who lives with you. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field } from 'coastal';
  import Again from '../../Again.svelte';
  import { createOperation } from '#lib/ui/operation.svelte.js';
  import { asker } from '../../ask.svelte';
  import { told } from '../../notes/told';
  import { address, limits, nameOf } from '../../people/joining';
  import Handed from '../../people/Links.svelte';
  import { Invites } from './invites.svelte';
  import { cameTo, left, mayAsk, says } from './sending';
  const invites = new Invites(), more = $derived(left(invites.allowed));
  onMount(() => { void invites.read(); });

  let asking = $state(false), open = $state(false), text = $state(''), email = $state(''), links: string[] = $state.raw([]), sending = createOperation();
  const begin = (ask: boolean) => { asking = ask; text = email = ''; sending.error = ''; open = true; };
  const to = $derived(email.trim()), good = $derived(asking || (!!text.trim() && (!to || address(to))));
  const send = () => { if (good) void sending.run(async () => { if (asking) await invites.ask(text.trim()); else { const link = await invites.make(text.trim(), to); if (to) told.say({ icon: 'mail', tone: 'success', title: 'Invite sent', line: to }); else links = [link]; } open = false; }); };
</script>

<Cells title="Invites" state={invites.failed ? 'wrong' : undefined} message={invites.failed || (invites.ready ? says(invites.allowed) : undefined)}>
  {#each invites.items as one (one.id)}
    {#snippet menu()}<Cell icon="trash" label="Take it back" danger onclick={() => (asker.now = { title: `Take back ${nameOf(one)}?`, message: 'The link stops working. It still counts as one you sent.', yes: 'Take it back', danger: true, run: () => void invites.back(one) })} />{/snippet}
    <Cell icon={one.status === 'claimed' ? 'userCheck' : 'mail'} label={nameOf(one)} value={cameTo(one)} busy={invites.taking === one.id} menu={one.status === 'active' ? menu : undefined} />
  {/each}
  {#if invites.next}<Cell icon="down" label="Show more" busy={invites.busy} onclick={() => void invites.read(invites.next!)} />{/if}
  {#if invites.failed}<Again busy={invites.busy} onretry={() => void invites.read()} />
  {:else if !invites.ready}<Cell icon="mail" label="Looking" busy />
  {:else if more}<Cell icon="plus" label="Invite someone" opens onclick={() => begin(false)} />
  {:else}<Cell icon="ticket" label={!mayAsk(invites.allowed) ? 'You asked an admin' : invites.allowed.grant ? 'Ask for more' : 'Ask for an invite'} opens={mayAsk(invites.allowed)} disabled={!mayAsk(invites.allowed)} onclick={() => begin(true)} />{/if}
</Cells>

<Dialog bind:open busy={sending.busy} title={!asking ? 'Invite someone' : invites.allowed.grant ? 'Ask for more' : 'Ask for an invite'} message={asking ? 'An admin sees who asks and what you write.' : to ? 'They get a letter with a link that works for a week.' : 'You get a link that works for a week, for one person.'} onsend={send}>
  <Cells material="fill" disabled={sending.busy} state={sending.error ? 'wrong' : undefined} message={sending.error || undefined}>
    {#if asking}<Cell icon="chat" label="Why"><Field placeholder="Optional" length={limits.label} autocomplete="off" bind:value={text} /></Cell>
    {:else}<Cell icon="user" label="For"><Field required length={limits.label} autocomplete="off" bind:value={text} /></Cell>
      {#if invites.allowed.letters}<Cell icon="mail" label="Email it to"><Field kind="email" placeholder="Optional" length={254} autocomplete="off" bind:value={email} /></Cell>{/if}{/if}
  </Cells>
  {#snippet actions()}<Button label="Cancel" disabled={sending.busy} onclick={() => (open = false)} /><Button tinted submit label={asking ? 'Ask' : 'Invite'} disabled={!good} busy={sending.busy} />{/snippet}
</Dialog>

<Handed {links} onclose={() => (links = [])} />
