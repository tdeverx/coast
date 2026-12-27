<!-- Where someone is in a book or a comic, written in by hand. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Field, Picker } from '../../coastal';
  import { readingSays } from './acts';
  import type { Made } from './badges';
  import { mine, type Reading, type Yours } from './yours.svelte';
  let { name, id, now, onclose }: { name: string; id: string; kind: Made; now: Yours; onclose: () => void } = $props();
  const at = untrack(() => now);
  let open = $state(true), stage: string = $state(at.reading ?? 'reading'), page = $state(String(at.page ?? 0)), pages = $state(at.pages ? String(at.pages) : '');
  const wrong = $derived(!!pages && +page > +pages);
  const save = () => { if (wrong) return; mine.set(id, { reading: stage as Reading, page: +page, pages: pages ? +pages : undefined, ...(stage === 'done' && { watched: true, last: new Date() }) }); open = false; };
</script>

<Dialog bind:open title={`Your place in ${name}`} {onclose} onsend={save}>
  <Cells material="fill" state={wrong ? 'wrong' : undefined} message={wrong ? 'The page you are on cannot be past the last one.' : 'Reaching the last page does not finish it. Choose Finished when you are done.'}>
    <Picker icon="book" label="State" bind:value={stage} options={Object.entries(readingSays).map(([value, label]) => ({ value, label }))} />
    <Cell icon="bookmark" label="Page"><Field kind="number" bind:value={page} min={0} max={1000000} required /></Cell>
    <Cell icon="layers" label="Of"><Field kind="number" bind:value={pages} min={1} max={1000000} note="Optional" placeholder="Your edition" /></Cell>
  </Cells>
  {#snippet actions()}<Button label="Cancel" onclick={() => (open = false)} /><Button tinted submit label="Save" disabled={wrong} />{/snippet}
</Dialog>
