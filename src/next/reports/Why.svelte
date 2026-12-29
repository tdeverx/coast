<!-- Why something can't be fixed, and what everyone who has it reads then. -->
<script lang="ts">
  import { Button, Cell, Cells, Field, Rows, Stack, Waiting } from 'coastal';
  import { whyNot } from '#lib/reports/model.js';
  import { shownOf } from '../titles';
  import type { Reports } from './reports.svelte';
  let { id, reports, onanswered }: { id: string; reports: Reports; onanswered: () => void } = $props();
  $effect(() => { if (!reports.one(id)) void reports.open(id); });
  const one = $derived(reports.one(id)), title = $derived(one && shownOf(one.item));
  let reason = $state<string>(whyNot[0]), own = $state(''), busy = $state(false);
  const says = $derived(own.trim() || reason);
  const tell = async () => { busy = true; try { if (await reports.step(id, 'no', says)) onanswered(); } finally { busy = false; } };
</script>

<Stack>
  {#if one && title}
    <Cells label="Why">
      {#each whyNot as text (text)}<Cell label={text} pressed={!own.trim() && reason === text} onclick={() => { reason = text; own = ''; }} />{/each}
      <Cell icon="chat" label="Own words"><Field bind:value={own} placeholder="Optional" length={200} /></Cell>
    </Cells>
    <Rows named label={one.many > 1 || !one.people[0] ? 'What they get' : `What ${one.people[0].name} gets`} notes={[{ id: 'told', title: `${title.name} stays as it is`, line: says, art: title.wide || undefined }]} />
    <Button tinted wide danger label="Tell them" {busy} onclick={() => void tell()} />
  {:else}<Waiting as="tiles" many={3} />{/if}
</Stack>
