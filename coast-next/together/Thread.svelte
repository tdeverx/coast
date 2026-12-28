<!-- What someone said, what the others said to that, and what you say. In the sidebar, wherever it was pressed. -->
<script lang="ts">
  import { Bubble, Button, Cell, Cells, Field, Group, Rows, Stack, reactions } from '../../coastal';
  import { useCore } from '../core/core.svelte';
  import { YOU, and, artOf, faceOf, facesOf, nameOf, nearly, type Did, type Said } from './data';
  import { keyOf, useCompany } from './state.svelte';
  let { one }: { one: Did } = $props();
  const core = useCore(), company = useCompany();
  let text = $state(''), feeling = $state(false);
  const id = $derived(keyOf(one)), mine = $derived(one.who[0] === YOU), where = $derived('where' in one ? (one as Said).where : undefined);
  const send = () => { if (!text.trim()) return; company.answer(id, text.trim()); text = ''; };
  const open = () => { if (one.title) core.open(one.title.id); else core.openWork(one.work!.kind, one.work!.id); };
</script>

<Stack onsend={send}>
  <Rows label="What it is about" notes={[{ id, big: true, title: nameOf(one), line: [and(one.who), where, nearly(-one.days)].filter(Boolean).join(', '), faces: facesOf(one.who), art: artOf(one), open }]} />
  <Group down gap="gap">
    <Bubble line={{ id, text: one.says ?? one.did, from: mine ? undefined : faceOf(one.who[0]!), signs: company.signs(one) }} you={faceOf(YOU)} reactions={feeling ? reactions : undefined} onreact={(sign) => { company.feel(id, sign); feeling = false; }} onclick={() => (feeling = !feeling)} />
    {#each company.answers(one) as line (line.id)}<Bubble {line} you={faceOf(YOU)} />{/each}
  </Group>
  <Cells label="Answer"><Cell icon="chat" label="Answer"><Field bind:value={text} placeholder={mine ? 'Add to it' : `To ${one.who[0]}`} name="answer" /></Cell></Cells>
  <Button submit wide icon="send" label="Send" disabled={!text.trim()} />
</Stack>
