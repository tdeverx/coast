<!-- For whoever looks after it: every problem once, with everyone it bothers. The one most people have stands first. -->
<script lang="ts">
  import { Button, Empty, Rows, Stack, Waiting } from 'coastal';
  import { shownOf } from '../titles';
  import type { Reports } from './reports.svelte';
  import { rowOf, waitsOf } from './words';
  let { reports, go }: { reports: Reports; go: (to: string) => void } = $props();
  $effect(() => { void reports.readWaits(); });
  const groups = $derived(waitsOf(reports.waits ?? []));
</script>

<Stack gap="section">
  {#if groups.length}{#each groups as { name, all } (name)}
    <Rows named label={name} notes={all.map((one) => { const { name, wide } = shownOf(one.item); return { id: one.id, big: true, title: name, line: rowOf(one), art: wide || undefined, faces: one.people.map(({ name, avatar }) => ({ name, art: avatar ?? undefined })), open: () => go(`answer:${one.id}`) }; })} />{/each}
  {:else if reports.failed}<Empty icon="warning" title="The reports can’t be reached" line="Coast did not answer."><Button icon="retry" label="Try again" onclick={() => void reports.readWaits()} /></Empty>
  {:else if reports.waits}<Empty icon="check" title="Nothing is wrong" line="As far as anyone told you." />
  {:else}<Waiting as="tiles" many={3} />{/if}
</Stack>
