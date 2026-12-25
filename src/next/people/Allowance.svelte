<!-- Whether a member may invite people by themselves, into which group, and how many. -->
<script lang="ts">
  import { Cell, Cells, Field, Picker } from 'coastal';
  import { asker } from '../ask.svelte';
  import { counted, nameOf, type Details, type Someone } from './access';
  import type { People } from './roster.svelte';
  let { who, people, details, disabled }: { who: Someone; people: People; details: Details; disabled: boolean } = $props();
  const none = 'none', most = 50, into = $derived(details.memberPreset);
  const pick = (to: string) => {
    if (to === (into ?? none)) return;
    if (to !== none) { void people.lets(who, to, details.quota ?? undefined); return; }
    asker.now = { title: `No more invites from ${nameOf(who)}?`, message: 'The links they sent that nobody used yet stop working.', yes: 'No more invites', danger: true, run: () => void people.lets(who, null) };
  };
  const many = (text: string) => { const to = counted(text, most, true); if (into && to && to !== details.quota) void people.lets(who, into, to); };
</script>

<Cells title="Invites">
  <Picker icon="mail" label="Can invite into" line={people.groups.length ? undefined : 'Make a group first'} disabled={disabled || !people.groups.length} options={[{ value: none, label: 'Not allowed' }, ...people.groups.map(({ id, name }) => ({ value: id, label: name }))]} bind:value={() => into ?? none, (to) => pick(to as string)} />
  {#if into}<Cell icon="ticket" label="In 30 days" {disabled}><Field kind="number" required min={1} max={most} note={details.quota === 1 ? 'person' : 'people'} value={String(details.quota ?? '')} ondone={many} /></Cell>{/if}
</Cells>
