<!-- One invite: what it gives, who sent it, who joined with it and how that went. Still open, it can get a new link or be taken back. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Empty, Field, Section, Stack, Waiting } from 'coastal';
  import { asker } from '../ask.svelte';
  import { told } from '../notes/told';
  import { accountOf, ends, memberFor, nameOf, statusLabel, until, usedOf, went, wentOf, type Claim, type Details } from './joining';
  import { One } from './joined.svelte';
  import Links from './Links.svelte';
  let { id, onrenewed, onperson, ongroup }: {
    id: string;
    /** A new link can make it another invite. This is the one to go on with. */
    onrenewed: (id: string) => void;
    /** To someone's own page, where there is one. */
    onperson?: (id: string) => void;
    ongroup?: (id: string) => void;
  } = $props();
  // Another invite is another page, so this one stays about the one it was opened for.
  const one = untrack(() => new One(id)), { invite: read, joined } = one, invite = $derived(read.data);
  $effect(() => untrack(() => void one.load()));

  let links: string[] = $state.raw([]), next = $state('');
  const renew = async () => { try { const made = await one.renew(); next = made.id; links = [made.link]; } catch (cause) { told.failed('The new link', cause); } };
  const seen = () => { links = []; if (next === id) void one.load(); else onrenewed(next); };
  const askNew = ({ maxUses, claimCount, email }: Details) => { const left = maxUses - claimCount; asker.now = { title: 'Make a new link?', message: `The old one stops working. The new one is good for the ${left} that ${left === 1 ? 'is' : 'are'} left.${email ? ` It also goes to ${email}.` : ''}`, yes: 'Make a new link', run: () => void renew() }; };
  const askBack = (invite: Details) => { asker.now = { title: `Take back ${nameOf(invite)}?`, message: 'The link stops working. Whoever joined with it stays.', yes: 'Take it back', danger: true, run: () => void one.takeBack() }; };

  const tones = { ready: 'success', setting: undefined, look: 'warning', failed: 'danger', gone: undefined } as const;
  const icons = { ready: 'userCheck', setting: 'clock', look: 'warning', failed: 'warning', gone: 'user' } as const;
</script>

{#snippet waiting()}<Waiting as="tiles" />{/snippet}
{#snippet failed()}<Empty sky="fog" title="This invite can’t be reached" line="It may be gone, or Coast did not answer."><Button material="clear" icon="retry" label="Try again" onclick={one.load} /></Empty>{/snippet}
{#snippet who(claim: Claim)}
  {@const how = wentOf(claim)}{@const person = claim.userId}
  {#if how === 'look' && person}
    {#snippet menu()}
      <Cell icon="check" label="It is there, its ID"><Field placeholder="From Jellyfin" length={36} autocomplete="off" ondone={(text) => { if (text.trim()) void one.looked(person, claim.username, text.trim()); }} /></Cell>
      <Cell icon="retry" label="It is not there, they can try again" onclick={() => void one.looked(person, claim.username)} />
    {/snippet}
    <Cell icon={icons[how]} tone={tones[how]} label={claim.username} line="Coast can’t tell whether Jellyfin made their account" long value={went[how]} busy={one.busy === person} disabled={!!one.busy} {menu} />
  {:else}<Cell icon={icons[how]} tone={tones[how]} label={claim.username} value={went[how]} opens={!!person && !!onperson} onclick={person && onperson ? () => onperson(person) : undefined} />{/if}
{/snippet}

<Section title={invite ? nameOf(invite) : 'Invite'} list instead={read.stage === 'loading' ? waiting : read.stage === 'failed' ? failed : undefined}>
  {#if invite}
    {@const open = invite.status === 'active'}{@const { presetId, issuerId } = invite}
    <Stack>
      <Cells label={nameOf(invite)}>
        <Cell icon="info" tone={invite.hasSetupFailure ? 'warning' : undefined} label="Now" value={invite.hasSetupFailure ? `${statusLabel(invite)}, setup failed` : statusLabel(invite)} />
        <Cell icon="ticket" label="Used" value={usedOf(invite)} />
        <Cell icon="calendar" label={ends(invite)} value={until(invite)} />
        {#if invite.email}<Cell icon="mail" label="Sent to" value={invite.email} />{/if}
        <Cell icon="user" label="From" value={invite.issuer ?? 'Someone who left'} opens={!!issuerId && !!onperson} onclick={issuerId && onperson ? () => onperson(issuerId) : undefined} />
      </Cells>
      <Cells title="What it gives">
        <Cell icon="friends" label="Group" value={invite.presetName ?? 'No group'} opens={!!presetId && !!ongroup} onclick={presetId && ongroup ? () => ongroup(presetId) : undefined} />
        <Cell icon="server" label="Jellyfin account" value={accountOf(invite.account)} />
        <Cell icon="userCheck" label="Member for" value={memberFor(invite.membershipDays)} />
      </Cells>
      {#if open}
        <Cells label="This invite">
          <Cell icon="refresh" label="Make a new link" busy={one.busy === 'renew'} disabled={!!one.busy} onclick={() => askNew(invite)} />
          <Cell icon="trash" label="Take it back" danger busy={one.busy === 'back'} disabled={!!one.busy} onclick={() => askBack(invite)} />
        </Cells>
      {/if}
    </Stack>
    <Cells title="Joined with it">
      {#if joined.stage === 'failed'}<Cell icon="warning" tone="warning" label="This didn’t load" line="Try again" onclick={() => joined.load()} />
      {:else if joined.stage === 'ready' && !joined.items.length}<Cell icon="user" label="Nobody yet" />{/if}
      {#each joined.items as claim (claim.id)}{@render who(claim)}{/each}
      {#if joined.next}<Cell icon="down" label="Show more" busy={joined.busy} onclick={joined.more} />{/if}
    </Cells>
  {/if}
</Section>

<Links {links} onclose={seen} />
