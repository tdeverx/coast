<!-- One invite: what it gives, who sent it, who joined with it and how that went. Still open, it can get a new link or be taken back. -->
<script lang="ts">
  import { Cell, Cells, Page, Section, Stack } from '../../../coastal';
  import { accountOf, failed, statusLabel, statusOf, went, type Invite } from '../../people/joining';
  import { asker } from '../ask.svelte';
  import type { Mine } from '../mine.svelte';
  import type { Running } from '../running.svelte';
  import Inviting from './Inviting.svelte';
  let { invite, running, mine, disabled = false, onperson, ongroup }: { invite: Invite; running: Running; mine: Mine; disabled?: boolean; onperson: (id: string) => void; ongroup: (id: string) => void } = $props();
  const people = $derived(running.people), open = $derived(statusOf(invite) === 'open');
  let showing = $state(false), links = $state<string[]>([]);
  const renew = () => { links = [running.renew(invite)]; showing = true; };
  const tones = { ready: 'success', setting: undefined, look: 'warning', failed: 'danger', gone: undefined } as const;
  const icons = { ready: 'userCheck', setting: 'clock', look: 'warning', failed: 'warning', gone: 'user' } as const;
</script>

<Page>
  <Section title={invite.name} list>
    <Stack>
      <Cells label={invite.name}>
        <Cell icon="info" tone={failed(invite) ? 'warning' : undefined} label="Now" value={failed(invite) && open ? `${statusLabel(invite)}, setup failed` : statusLabel(invite)} />
        <Cell icon="ticket" label="Used" value={`${invite.used} of ${invite.of}`} />
        <Cell icon="calendar" label={open ? 'Works until' : 'Worked until'} value={invite.until} />
        <Cell icon="user" label="From" value={people.one(invite.by)?.name ?? 'Someone who left'} />
      </Cells>
      <Cells title="What it gives">
        <Cell icon="friends" label="Group" value={people.group(invite.group)?.name ?? 'No group'} opens={!!people.group(invite.group)} onclick={people.group(invite.group) ? () => ongroup(invite.group) : undefined} />
        <Cell icon="server" label="Jellyfin account" value={accountOf(invite.account)} />
        <Cell icon="userCheck" label="Member for" value={invite.member || 'No end'} />
      </Cells>
      {#if open}
        <Cells label="This invite">
          <Cell icon="refresh" label="Make a new link" {disabled} onclick={() => (asker.now = { title: 'Make a new link?', message: `The old one stops working. The new one is good for the ${invite.of - invite.used} that ${invite.of - invite.used === 1 ? 'is' : 'are'} left.`, yes: 'Make a new link', run: renew })} />
          <Cell icon="trash" label="Take it back" danger {disabled} onclick={() => (asker.now = { title: `Take back ${invite.name}?`, message: 'The link stops working. Whoever joined with it stays.', yes: 'Take it back', danger: true, run: () => running.takeBack(invite) })} />
        </Cells>
      {/if}
    </Stack>
    <Cells title="Joined with it">
      {#if !invite.joined.length}<Cell icon="user" label="Nobody yet" />{/if}
      {#each invite.joined as one (one.name)}{@const who = one.id ? people.one(one.id) : undefined}
        {#if one.state === 'look'}
          {#snippet menu()}
            <Cell icon="check" label={`It is ${one.name} in Jellyfin`} onclick={() => running.looked(invite, one.name, true)} />
            <Cell icon="retry" label="It is not there, try again" onclick={() => running.looked(invite, one.name, false)} />
          {/snippet}
          <Cell icon={icons[one.state]} tone={tones[one.state]} label={one.name} line="Coast can’t tell whether Jellyfin made their account" long value={went[one.state]} {disabled} {menu} />
        {:else}<Cell art={who?.face} icon={who?.face ? undefined : icons[one.state]} tone={who?.face ? undefined : tones[one.state]} label={who?.name ?? one.name} value={went[one.state]} opens={!!who} onclick={who ? () => onperson(who.id) : undefined} />{/if}
      {/each}
    </Cells>
  </Section>
</Page>

<Inviting bind:open={showing} {running} {mine} bind:links />
