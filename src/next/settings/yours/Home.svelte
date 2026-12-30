<!-- Who lives in your home, and the ways to add someone. One group of the page about you. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Field } from 'coastal';
  import Again from '../../Again.svelte';
  import type { HomeMemberProof } from '#lib/auth/home-profile.js';
  import { createOperation } from '#lib/ui/operation.svelte.js';
  import { page } from '$app/state';
  import AskHome from './AskHome.svelte';
  import { homes } from './homes.svelte';
  import { about, isPin, whoOf } from './living';
  let { onopen }: { onopen: (id: string) => void } = $props();
  /** Everyone but you, who the page is about already. */
  const others = $derived(homes.profiles.filter((one) => whoOf(one) !== 'you'));

  let asking = $state(false);
  let doing = $state<'new' | 'link'>('new'), open = $state(false), sending = createOperation();
  let name = $state(''), password = $state(''), pin = $state(''), member = $state.raw<HomeMemberProof>();
  /** Nothing of a password or a PIN stays behind. */
  const forget = () => { name = password = pin = ''; member = undefined; sending.error = ''; };
  const begin = (what: typeof doing) => { doing = what; forget(); open = true; };
  /** An admin can't be in a home without a PIN. */
  const must = $derived(!!member?.mustLock && !member.locked);
  const good = $derived((must || pin ? isPin(pin) : true) && (!!member || (!!name.trim() && (doing === 'new' || !!password))));
  const title = $derived(member ? `Add ${member.name}?` : doing === 'new' ? 'A new profile' : 'Someone with an account');
  const says = $derived(member ? (member.locked ? 'Their PIN comes along.' : must ? 'They are an admin, so they need a PIN to be in your home.' : 'Without a PIN, everyone in your home can open their account.') : doing === 'new' ? 'It has no libraries yet. You choose what it can do next.' : 'They sign in here once. They keep their account and join your home.');
  const send = () => {
    if (!good) return;
    void sending.run(async () => {
      if (doing === 'new') { const id = await homes.add(name, pin); open = false; onopen(id); }
      else if (member) { await homes.link(member.proof, member.locked ? '' : pin); open = false; }
      else { try { member = await homes.verify(name.trim(), password); } finally { password = ''; } }
    });
  };
</script>

{#snippet add()}
  <Cell icon="user" label="A new profile" line="Without an account" onclick={() => begin('new')} />
  {#if page.data.capabilities?.social === true}<Cell icon="friends" label="Ask a friend" line="They say yes or no" onclick={() => (asking = true)} />{/if}
  <Cell icon="link" label="Someone with an account" line="They sign in here" onclick={() => begin('link')} />
{/snippet}

<Cells title="Your home" state={homes.failed ? 'wrong' : undefined} message={homes.failed || undefined}>
  {#each homes.invited as one (one.id)}<Cell icon="user" art={one.artwork?.image} label={`${one.home}’s home`} line="Asks you to join" opens onclick={() => onopen(one.id)} />{/each}
  {#if homes.own.length}
    {#each homes.own as one (one.id)}<Cell icon="home" label={`${one.home}’s home`} opens onclick={() => onopen(one.id)} />{/each}
  {:else}
    {#each others as one (one.id)}<Cell icon="user" art={one.artwork?.image} label={one.name} line={about(one)} opens onclick={() => onopen(one.id)} />{/each}
    {#each homes.asked as one (one.id)}<Cell icon="user" art={one.artwork?.image} label={one.name} line="Asked to join" opens onclick={() => onopen(one.id)} />{/each}
    {#if homes.profiles.length}<Cell icon="plus" label="Add someone" menu={add} />{/if}
  {/if}
  {#if homes.failed}<Again busy={homes.busy} onretry={() => void homes.read()} />
  {:else if !homes.ready}<Cell icon="home" label="Looking" busy />{/if}
</Cells>

<Dialog bind:open busy={sending.busy} {title} message={says} onsend={send} onclose={forget}>
  <Cells material="fill" disabled={sending.busy} state={sending.error ? 'wrong' : undefined} message={sending.error || undefined}>
    {#if member}<Cell icon="user" art={member.artwork?.image} label={member.name} value={member.username} />
    {:else}<Cell icon={doing === 'new' ? 'user' : 'atSign'} label={doing === 'new' ? 'Name' : 'Username'}><Field required length={60} autocomplete="off" bind:value={name} /></Cell>{/if}
    {#if doing === 'link' && !member}<Cell icon="key" label="Password"><Field kind="password" required autocomplete="off" bind:value={password} /></Cell>
    {:else if !member?.locked}<Cell icon="shield" label="PIN"><Field kind="password" length={4} pattern={'[0-9]{4}'} autocomplete="off" placeholder={must ? 'Four digits' : 'Optional, four digits'} bind:value={pin} /></Cell>{/if}
  </Cells>
  {#snippet actions()}<Button label="Cancel" disabled={sending.busy} onclick={() => (open = false)} /><Button tinted submit label={doing === 'link' && !member ? 'Go on' : 'Add'} disabled={!good} busy={sending.busy} />{/snippet}
</Dialog>

{#if asking}<AskHome onclose={() => (asking = false)} />{/if}
