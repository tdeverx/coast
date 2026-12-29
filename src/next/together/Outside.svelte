<!-- All of what someone outside Coast said. It is answered where it was written. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { Button, Cell, Cells, Rating, Rows, Stack } from 'coastal';
  import { useHub } from '../hub/hub.svelte';
  import type { Talk } from './model';
  let { topic }: { topic: Extract<Talk, { view: 'outside' }> } = $props();
  const hub = useHub(), { title, said } = $derived(topic);
  function open() { hub.close(); void goto(title.href); }
</script>

<Stack>
  <Rows label="What it is about" notes={[{ id: title.id, big: true, title: title.name, line: said.from.name, faces: [said.from], art: title.wide, open }]} />
  <Cells label={said.from.name}>
    {#if said.stars}<Cell only label={`${said.stars} stars`}><Rating value={said.stars} disabled /></Cell>{/if}
    {#if said.verdict}<Cell icon={said.verdict.good ? 'check' : 'close'} label={said.verdict.label} />{/if}
    <Cell icon={said.hidden ? 'eyeOff' : 'chat'} label={said.hidden ? said.words : 'They wrote'} long line={said.hidden ? `You can read it on ${said.service}.` : said.words} />
  </Cells>
  {#if said.href}<Button icon="external" label={`Open on ${said.service}`} href={said.href} />{/if}
</Stack>
