<!-- Everything you told, by what you can do about it. What was just told can be taken back for a few seconds. -->
<script lang="ts">
  import { Button, Empty, Rows, Stack, Waiting, type NoteContent } from 'coastal';
  import type { ReportEntry } from '#lib/reports/model.js';
  import { shownOf } from '../titles';
  import type { Reports } from './reports.svelte';
  import { look } from './look';
  import { groupsOf, rowOf } from './words';
  let { reports, go }: { reports: Reports; go: (to: string) => void } = $props();
  $effect(() => { void reports.read(); });
  const groups = $derived(groupsOf(reports.mine ?? []));
  const row = (one: ReportEntry): NoteContent => {
    const { name, wide } = shownOf(one.item), fresh = reports.fresh?.id === one.id, ends = fresh ? reports.fresh!.ends : undefined;
    return {
      id: one.id, title: name, line: fresh ? `${rowOf(one)}. Sent just now` : rowOf(one), art: wide || undefined, big: one.stage === 'fixed', ends, open: () => go(`one:${one.id}`),
      actions: ends ? [{ text: 'Undo', icon: 'undo', runs: true, run: () => void reports.undo() }] : one.stage === 'fixed' ? [{ text: 'Check it', tone: 'success', run: () => look(one) }] : undefined,
    };
  };
</script>

<Stack gap="section">
  {#if groups.length}{#each groups as { name, all } (name)}<Rows named label={name} notes={all.map(row)} />{/each}
  {:else if reports.failed}<Empty icon="warning" title="Your reports can’t be reached" line="Coast did not answer."><Button icon="retry" label="Try again" onclick={() => void reports.read()} /></Empty>
  {:else if reports.mine}<Empty icon="flag" title="Nothing reported" line="Press the flag on anything that isn’t right." />
  {:else}<Waiting as="tiles" many={3} />{/if}
</Stack>
