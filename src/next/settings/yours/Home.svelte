<!-- Who lives in your home, and the two ways to add someone. One group of the page of your account. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field } from 'coastal';
  import type { HomeMemberProof } from '#lib/auth/home-profile.js';
  import { createOperation } from '#lib/ui/operation.svelte.js';
  import { homes } from './homes.svelte';
  import { about, isPin } from './living';
  let { who, onopen }: { /** Whose home it is. */ who: string; onopen: (id: string) => void } = $props();
  onMount(() => { void homes.read(untrack(() => who)); });

  let doing = $state<'new' | 'link'>('new'), open = $state(false), sending = createOperation();
  let name = $state(''), password = $state(''), pin = $state(''), member = $state.raw<HomeMemberProof>();
  /** Nothing of a password or a PIN stays behind. */
  const forget = () => { name = password = pin = ''; member = undefined; sending.error = ''; };
  const begin = (what: typeof doing) => { doing = what; forget(); open = true; };
  const good = $derived((!pin || isPin(pin)) && (!!member || (!!name.trim() && (doing === 'new' || !!password))));
  const title = $derived(member ? `Add ${member.name}?` : doing === 'new' ? 'A new profile' : 'Someone with an account');
  const says = $derived(member ? (member.locked ? 'Their PIN comes along.' : 'Without a PIN, everyone in your home can open their account.') : doing === 'new' ? 'It has no libraries yet. You choose what it can do next.' : 'They sign in here once. They keep their account and join your home.');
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
  <Cell icon="link" label="Someone with an account" onclick={() => begin('link')} />
{/snippet}

<Cells title="Your home" state={homes.failed ? 'wrong' : undefined} message={homes.failed || undefined}>
  {#if homes.own.length}
    {#each homes.own as one (one.id)}<Cell icon="home" label={`${one.home}’s home`} line={`You are ${one.name} there`} opens onclick={() => onopen(one.id)} />{/each}
  {:else}
    {#each homes.profiles as one (one.id)}<Cell icon="user" art={one.artwork?.image} label={one.name} line={about(one)} opens onclick={() => onopen(one.id)} />{/each}
    {#if homes.profiles.length}<Cell icon="plus" label="Add someone" menu={add} />{/if}
  {/if}
  {#if homes.failed}<Cell icon="refresh" label="Try again" busy={homes.busy} onclick={() => void homes.read()} />
  {:else if !homes.ready}<Cell icon="home" label="Looking" busy />{/if}
</Cells>

<Dialog bind:open busy={sending.busy} {title} message={says} onsend={send} onclose={forget}>
  <Cells material="fill" disabled={sending.busy} state={sending.error ? 'wrong' : undefined} message={sending.error || undefined}>
    {#if member}<Cell icon="user" art={member.artwork?.image} label={member.name} value={member.username} />
    {:else}<Cell icon="user" label={doing === 'new' ? 'Name' : 'Username'}><Field required length={60} autocomplete="off" bind:value={name} /></Cell>{/if}
    {#if doing === 'link' && !member}<Cell icon="key" label="Password"><Field kind="password" required autocomplete="off" bind:value={password} /></Cell>
    {:else if !member?.locked}<Cell icon="shield" label="PIN"><Field kind="password" length={4} pattern={'[0-9]{4}'} autocomplete="off" note="Optional" placeholder="Four digits" bind:value={pin} /></Cell>{/if}
  </Cells>
  {#snippet actions()}<Button label="Cancel" disabled={sending.busy} onclick={() => (open = false)} /><Button tinted submit label={doing === 'link' && !member ? 'Go on' : 'Add'} disabled={!good} busy={sending.busy} />{/snippet}
</Dialog>
