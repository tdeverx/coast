<!-- Every invite that went out, the ones asked for, and what came of them. A page in the People tab. -->
<script lang="ts">
  import { Button, Cell, Cells, Page, Section, Segmented, Stack } from '../../../coastal';
  import { everything, failed, funnel, pick, statuses, statusLabel, statusOf, type Invite, type Which } from '../../people/joining';
  import type { Mine } from '../mine.svelte';
  import type { Running } from '../running.svelte';
  import Inviting from './Inviting.svelte';
  let { running, mine, disabled = false, onopen }: { running: Running; mine: Mine; disabled?: boolean; onopen: (id: string) => void } = $props();
  const people = $derived(running.people);
  let which = $state<Which>({ ...everything }), inviting = $state(false);
  /** As many as Coast lists at once today, and that many more on a press. */
  const page = 30;
  let shown = $state(page);
  const found = $derived(pick(running.invites, which)), came = $derived(funnel(running.invites));
  const senders = $derived([...new Set(running.invites.map(({ by }) => by))].map((id) => people.one(id)).filter((one) => !!one));
  const narrowed = $derived(!!which.by || !!which.group || which.soon);
  const about = (one: Invite) => [people.group(one.group)?.name ?? 'No group', failed(one) ? 'Setup failed' : statusOf(one) === 'open' ? `until ${one.until}` : statusLabel(one).toLowerCase()].join(', ');
</script>

{#snippet narrow()}
  <Cell heading label="From" />
  <Cell label="Anyone" keeps pressed={!which.by} onclick={() => (which.by = '')} />
  {#each senders as one (one.id)}<Cell art={one.face} label={one.name} keeps pressed={which.by === one.id} onclick={() => (which.by = one.id)} />{/each}
  <Cell heading label="Group" />
  <Cell label="Any" keeps pressed={!which.group} onclick={() => (which.group = '')} />
  {#each people.groups as one (one.id)}<Cell label={one.name} keeps pressed={which.group === one.id} onclick={() => (which.group = one.id)} />{/each}
  <Cell heading label="Ends" />
  <Cell label="Any time" keeps pressed={!which.soon} onclick={() => (which.soon = false)} />
  <Cell label="This week" keeps pressed={which.soon} onclick={() => (which.soon = true)} />
{/snippet}
{#snippet end()}
  <Stack across="wrap">
    <Segmented label="Which invites" options={statuses} bind:value={() => which.status as string, (to) => { which.status = to as Which['status']; shown = page; }} />
    <Button bare icon="filter" label={narrowed ? 'Narrowed down' : 'Narrow down'} news={narrowed} menu={narrow} />
  </Stack>
{/snippet}

<Page>
  <Section title="Invites" list {end}>
    <Cells label="Invites">
      {#if !found.length}<Cell icon="check" label="None like that" />{/if}
      {#each found.slice(0, shown) as one (one.id)}
        <Cell icon="mail" tone={failed(one) ? 'warning' : undefined} label={one.name} line={about(one)} value={`${one.used} of ${one.of}`} opens onclick={() => onopen(one.id)} />
      {/each}
      {#if found.length > shown}<Cell icon="down" label="More" value={String(found.length - shown)} onclick={() => (shown += page)} />{/if}
    </Cells>
    <Stack>
      <Cells label="New">
        <Cell icon="plus" label="Invite someone" opens {disabled} onclick={() => (inviting = true)} />
      </Cells>
      <Cells title="Last 30 days">
        <Cell icon="mail" label="Sent" value={String(came.sent)} />
        <Cell icon="user" label="Joined" value={String(came.joined)} />
        <Cell icon="userCheck" label="Ready" value={String(came.ready)} />
        <Cell icon="warning" label="Setup failed" value={String(came.failed)} />
      </Cells>
    </Stack>
  </Section>
</Page>

<Inviting bind:open={inviting} {running} {mine} />
