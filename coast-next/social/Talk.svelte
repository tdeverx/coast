<!-- What someone told, what the others said to that, and what you say. In the sidebar. -->
<script lang="ts">
  import { Bubble, Button, Cell, Cells, Field, Group, Rows, Stack, reactions } from '../../coastal';
  import { and, faces, when, wordsOf, you, type Post } from './feed';
  import type { Does } from './ideas';
  import { wideOf } from './pool';
  import type { Told } from './told.svelte';
  let { post, told, does }: { post: Post; told: Told; does: Does } = $props();
  let text = $state(''), feeling = $state(false);
  const first = $derived({ id: post.id, text: wordsOf(post) ?? post.did, from: faces(...post.who)[0], signs: told.signs(post) });
  const send = () => { if (!text.trim()) return; told.answer(post, text.trim()); text = ''; };
</script>

<Stack onsend={send}>
  <Rows label="What it is about" notes={[{ id: post.id, big: true, title: post.title.name, line: `${and(post.who)}, ${when(post)}`, faces: faces(...post.who), art: wideOf(post.title), open: () => does.open(post.title.id) }]} />
  <Group down gap="gap">
    <Bubble line={first} {you} reactions={feeling ? reactions : undefined} onreact={(sign) => { told.feel(post, sign); feeling = false; }} onclick={() => (feeling = !feeling)} />
    {#each told.answers(post) as line (line.id)}<Bubble {line} {you} />{/each}
  </Group>
  <Cells label="Answer"><Cell icon="chat" label="Answer"><Field bind:value={text} placeholder={`To ${post.who[0]}`} name="answer" /></Cell></Cells>
  <Button submit wide icon="send" label="Send" disabled={!text.trim()} />
</Stack>
