<!--
  What someone thinks of the whole of something: their stars, and their words if they had any. It is not a message, so it is not drawn as one: it is a note on the picture of what it is about.
  The stars are always there. The words wait until you have finished it yourself. The line to answer in is the same as everywhere, and opens it in the sidebar.
-->
<script lang="ts">
  import { Rating, Rows, Stack, Text, type NoteContent } from '../../coastal';
  import { YOU, artOf, faceOf, nameOf, when, type Review } from './data';
  import Entry from './Entry.svelte';
  import { keyOf, useCompany } from './state.svelte';
  let { one, on = 'both', bare = false }: { one: Review; /** What the page already says: whose it is, or what it is about. */ on?: 'both' | 'person' | 'thing'; /** In the sidebar, where the line to answer in stands under it. */ bare?: boolean } = $props();
  const company = useCompany();
  const who = $derived(one.who[0] === YOU ? 'You' : one.who[0]!), many = $derived(company.answers(one).length), loved = $derived(company.signs(one)?.reduce((sum, { count }) => sum + count, 0) ?? 0);
  const note = $derived<NoteContent>({
    id: one.key, title: on === 'person' ? nameOf(one) : on === 'thing' ? who : `${who} on ${nameOf(one)}`,
    line: [when(one), many && `${many} ${many === 1 ? 'answer' : 'answers'}`, loved && `${loved} loved it`].filter(Boolean).join(', '),
    faces: on === 'person' ? undefined : [faceOf(one.who[0]!)], art: artOf(one), own, open: bare ? undefined : () => company.answerTo(one),
  });
</script>

{#snippet own()}<Stack gap="nest"><Rating label={`${who}: ${one.stars} stars`} value={one.stars} disabled />{#if one.sealed}<Text quiet>The words wait until you have finished it</Text>{:else if one.says}<Text>{one.says}</Text>{/if}{#if !bare}<Entry hint={one.who[0] === YOU ? 'Add to it' : `Answer ${one.who[0]}`} onwrite={() => company.answerTo(one)} onreact={(sign) => company.feel(keyOf(one), sign)} />{/if}</Stack>{/snippet}
<Rows label={note.title} notes={[note]} />
