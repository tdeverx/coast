<!-- For whoever looks after it: every problem once, with everyone it bothers. The one most people have stands first. -->
<script lang="ts">
  import { Button, Empty, Rows, Stack, Waiting } from 'coastal';
  import type { Reports } from './reports.svelte';
  import { reportRow } from './row';
  import { waitsOf } from './words';
  let { reports, go }: { reports: Reports; go: (to: string) => void } = $props();
  $effect(() => { void reports.readWaits(); });
  const groups = $derived(waitsOf(reports.waits ?? []));
</script>

<Stack gap="section">
  {#if groups.length}{#each groups as { name, all } (name)}
    <Rows named label={name} notes={all.map((one) => ({ ...reportRow(one, () => go(`answer:${one.id}`)), big: true }))} />{/each}
  {:else if reports.failed}<Empty icon="warning" title="The reports can’t be reached" line="Coast did not answer."><Button icon="retry" label="Try again" onclick={() => void reports.readWaits()} /></Empty>
  {:else if reports.waits}<Empty icon="check" title="Nothing is wrong" line="As far as anyone told you." />
  {:else}<Waiting as="tiles" many={3} />{/if}
</Stack>
