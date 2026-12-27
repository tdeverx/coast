<!-- Everyone as a row on what they are in the middle of. Press the row for their page, or Play to go straight on. Whoever has a PIN keeps theirs to themselves. -->
<script lang="ts">
  import { Avatar, Dock, Edge, Plane, Rows, Stack, Swap, Text, type NoteContent } from '../../../coastal';
  import Answer from '../Answer.svelte';
  import type { Picking } from '../picking.svelte';
  let { picking, high }: { picking: Picking; high: number } = $props();
  const says = $derived(picking.line ?? 'Who’s watching?');
  const rows = $derived(picking.all.map(({ id, name, face }): NoteContent => {
    const on = picking.doing(id);
    return { id, title: name, faces: [{ name, art: face }], open: () => picking.pick(id), ...(on ? { line: `${on.what.title}, ${on.left}`, art: on.what.art, actions: [{ text: `Play ${on.what.title}`, icon: 'play', tone: 'success', run: () => picking.pick(id, on.what) }] } : { line: 'Asks for a PIN', sign: 'key' }) };
  }));
</script>

<Edge at="bottom" shade stands={high} />
<Plane><Dock at="center"><Stack gap="section">
  <Stack center><Swap fit what={says}>{#snippet children(says)}<Text as="h1" role="title">{says}</Text>{/snippet}</Swap></Stack>
  <Swap fit="high" id={picking.asks ?? 'all'} what={picking.asking ? picking.person : rows}>{#snippet children(what)}{#if Array.isArray(what)}<Rows label="Profiles" notes={what} />{:else}<Stack center><Avatar name={what.name} art={what.face} /><Text role="title">{what.name}</Text><Answer {picking} only /></Stack>{/if}{/snippet}</Swap>
</Stack></Dock></Plane>
