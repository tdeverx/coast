<!-- The chapters of what someone listens to, and the one that is on. Goes on a page of the pill that holds the controls. -->
<script lang="ts">
  import { Cell, Cells, Lazy, Scroll, Stack, clock } from 'coastal';
  import type { Listening } from './listening.svelte';
  let { listening }: { listening: Listening } = $props();
  const chapters = $derived((listening.book?.chapters ?? []).map((one, i) => ({ ...one, i })));
</script>

<Stack>
  <Scroll label="Chapters"><Cells material="fill" label="Chapters"><Lazy label="Chapters" gap="tight" items={chapters} key={({ i }) => String(i)}>
    {#snippet children({ title, at, i })}<Cell label={title} value={clock(at)} pressed={i === listening.chapter} onclick={() => listening.pick(i)} />{/snippet}
  </Lazy></Cells></Scroll>
</Stack>
