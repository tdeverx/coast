<!-- The form for an invite, and after it the links, which are only shown this once. Also shows the one new link of an invite that got another. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Field, Picker } from '../../../coastal';
  import { accounts, limits, type Account } from '../../people/joining';
  import type { Mine } from '../mine.svelte';
  import type { Running } from '../running.svelte';
  let { open = $bindable(false), running, mine, links = $bindable([]) }: {
    open?: boolean; running: Running; mine: Mine;
    /** What to hand over. Filled from outside, it only shows those. */
    links?: string[];
  } = $props();
  const people = $derived(running.people);
  let name = $state(''), group = $state(''), account = $state<Account>('coast'), member = $state(''), until = $state('Sunday'), many = $state('1'), count = $state('1'), copied = $state(false);
  /** Starts over whenever it opens to be filled in. */
  let was = false;
  $effect.pre(() => { if (open && !was && !links.length) { name = ''; group = people.groups.at(-1)!.id; account = 'coast'; member = ''; until = 'Sunday'; many = count = '1'; } if (open !== was) { was = open; copied = false; } });

  /** A group with an age limit or hours only holds on a Jellyfin account Coast looks after. */
  const limited = $derived(!!group && (people.group(group)?.rights.age !== 'None' || mine.hours(group).windows.length > 0));
  const without = $derived(!running.services.jellyfin);
  const kinds = $derived(accounts.map((one) => ({ ...one, disabled: one.value === 'coast' ? limited : without || (limited && one.value !== 'managed') })));
  $effect.pre(() => { if (kinds.find(({ value }) => value === account)?.disabled) account = kinds.find(({ disabled }) => !disabled)?.value ?? 'coast'; });
  const why = $derived(without ? 'Jellyfin is not connected' : limited ? `${people.group(group)!.name} has limits only Jellyfin can hold` : undefined);
  const lasts = $derived([...new Set(['', '30 days', '90 days', '365 days', member])].map((value) => ({ value, label: value || 'No end' })));
  const within = (text: string, most: number) => { const value = Number(text); return Number.isInteger(value) && value >= 1 && value <= most; };
  const good = $derived(!!name.trim() && within(many, limits.people) && within(count, limits.links) && !kinds.find(({ value }) => value === account)?.disabled);
  const send = () => { if (good) links = running.invite({ name: name.trim(), group, account, member, until, of: Number(many) }, Number(count)); };
  const copy = () => { void navigator.clipboard?.writeText(links.join('\n')); copied = true; };
</script>

{#snippet days()}<Cell icon="calendar" label="Another"><Field kind="number" min={1} max={limits.memberDays} note="days" ondone={(text) => { if (within(text, limits.memberDays)) member = `${Number(text)} days`; }} /></Cell>{/snippet}

<Dialog bind:open title={!links.length ? 'Invite someone' : links.length > 1 ? `${links.length} links` : 'The link'} message={!links.length ? undefined : links.length > 1 ? 'You only see them now.' : 'You only see it now.'} onsend={send} onclose={() => (links = [])}>
  <Cells material="fill">
    {#if links.length}
      {#each links as link, i (link)}<Cell icon="link" label={links.length > 1 ? `Link ${i + 1}` : 'Link'}><Field readonly value={link} /></Cell>{/each}
    {:else}
      <Cell icon="uppercase" label="For"><Field required length={limits.label} bind:value={name} /></Cell>
      <Picker icon="friends" label="Group" options={people.groups.map(({ id, name }) => ({ value: id, label: name }))} bind:value={group} />
      <Picker icon="server" label="Jellyfin account" line={why} options={kinds} bind:value={() => account as string, (to) => { account = to as Account; }} />
      <Picker icon="userCheck" label="Member for" options={lasts} empty="No end" more={days} bind:value={member} />
      <Picker icon="calendar" label="Link works until" options={['tomorrow', 'Sunday', '7 January', '23 January'].map((value) => ({ value, label: value }))} bind:value={until} />
      <Cell icon="ticket" label="Good for"><Field kind="number" min={1} max={limits.people} note={many === '1' ? 'person' : 'people'} bind:value={many} /></Cell>
      <Cell icon="copy" label="Make"><Field kind="number" min={1} max={limits.links} note={count === '1' ? 'link' : 'links'} bind:value={count} /></Cell>
    {/if}
  </Cells>
  {#snippet actions()}
    {#if links.length}{#if links.length > 1}<Button icon="copy" label="Copy all" whenOn={{ icon: 'check', label: 'Copied' }} pressed={copied} onclick={copy} />{/if}<Button tinted label="Done" onclick={() => (open = false)} />
    {:else}<Button label="Cancel" onclick={() => (open = false)} /><Button tinted submit label={count === '1' ? 'Invite' : `Make ${count} links`} disabled={!good} />{/if}
  {/snippet}
</Dialog>
