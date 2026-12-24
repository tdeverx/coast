<!-- How someone new gets in: the rules, and the invites that are out. Stands under everyone on the People tab. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Field, Picker, Section, Stack } from '../../../coastal';
  import type { Settings } from '../list.svelte';
  import Lines from '../Lines.svelte';
  import { another } from '../mine.svelte';
  import type { Running } from '../running.svelte';
  let { running, settings, disabled = false }: { running: Running; settings: Settings; disabled?: boolean } = $props();
  const people = $derived(running.people);
  let open = $state(false), name = $state(''), group = $state('members'), until = $state('Sunday'), many = $state('1');
  const start = () => { name = ''; group = people.groups.at(-1)!.id; until = 'Sunday'; many = '1'; open = true; };
  const send = () => { const of = Number(many); if (!name.trim() || !(of >= 1 && of <= 50)) return; running.invites.unshift({ id: another('invite'), name, group, used: 0, of, until }); open = false; };
</script>

<Section title="Joining" list>
  <Lines of="joining" {settings} {disabled} />
  <Cells title="Invites">
    {#each running.invites as one (one.id)}
      {#snippet menu()}<Cell icon="copy" label="Copy the link" /><Cell icon="refresh" label="Make a new link" /><Cell icon="trash" label="Take it back" danger onclick={() => { running.invites = running.invites.filter(({ id }) => id !== one.id); }} />{/snippet}
      <Cell icon="mail" label={one.name} line={`${people.group(one.group)?.name ?? 'No group'}, until ${one.until}`} value={`${one.used} of ${one.of}`} {disabled} {menu} />
    {/each}
    <Cell icon="plus" label="Invite someone" opens {disabled} onclick={start} />
  </Cells>
</Section>

<Dialog bind:open title="Invite someone" onsend={send}>
  <Cells material="fill">
    <Cell icon="uppercase" label="For"><Field required bind:value={name} /></Cell>
    <Picker icon="friends" label="Group" options={people.groups.map(({ id, name }) => ({ value: id, label: name }))} bind:value={group} />
    <Picker icon="calendar" label="Until" options={['tomorrow', 'Sunday', '7 January', '23 January'].map((value) => ({ value, label: value }))} bind:value={until} />
    <Cell icon="ticket" label="Good for"><Field kind="number" min={1} max={50} note="people" bind:value={many} /></Cell>
  </Cells>
  {#snippet actions()}<Button label="Cancel" onclick={() => (open = false)} /><Button tinted submit label="Invite" disabled={!name.trim()} />{/snippet}
</Dialog>
