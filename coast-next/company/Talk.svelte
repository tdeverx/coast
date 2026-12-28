<!-- What someone said about a title, and what you say to that. In the sidebar. -->
<script lang="ts">
  import { Bubble, Button, Cell, Cells, Field, Group, Rows, Stack, reactions } from '../../coastal';
  import { useCore } from '../core/core.svelte';
  import { YOU, and, artOf, faceOf, facesOf, nameOf, nearly, type Did } from './data';
  import { useCompany } from './state.svelte';
  let { one }: { one: Did } = $props();
  const core = useCore(), company = useCompany();
  let text = $state(''), feeling = $state(false);
  const id = $derived(`${one.who[0]} ${one.id}`);
  const send = () => { if (!text.trim()) return; company.answer(id, text.trim()); text = ''; };
</script>

<Stack onsend={send}>
  <Rows label="What it is about" notes={[{ id, big: true, title: nameOf(one), line: `${and(one.who)}, ${nearly(-one.days)}`, faces: facesOf(one.who), art: artOf(one), open: () => core.open(one.id) }]} />
  <Group down gap="gap">
    <Bubble line={{ id, text: one.says ?? one.did, from: faceOf(one.who[0]!), signs: company.signs(id) }} you={faceOf(YOU)} reactions={feeling ? reactions : undefined} onreact={(sign) => { company.feel(id, sign); feeling = false; }} onclick={() => (feeling = !feeling)} />
    {#each company.answers(id) as line (line.id)}<Bubble {line} you={faceOf(YOU)} />{/each}
  </Group>
  <Cells label="Answer"><Cell icon="chat" label="Answer"><Field bind:value={text} placeholder={`To ${one.who[0]}`} name="answer" /></Cell></Cells>
  <Button submit wide icon="send" label="Send" disabled={!text.trim()} />
</Stack>
