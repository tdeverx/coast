<!-- 5. One word for it, beside the stars. The word is what Coast learns most from, and the row under it answers at once with more of that. -->
<script module lang="ts">
  export const idea = { group: 'Rating it', name: 'One word', says: 'A word for it beside the stars. The row under it answers at once with more of that.' };
</script>
<script lang="ts">
  import { Button, Card, Rating, Stack, Swap, Text } from '../../../coastal';
  import { Back, Next, shelf, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it), words = ['Funny', 'Tense', 'Beautiful', 'Clever', 'Sad', 'Slow', 'Confusing', 'Too long'];
  let word = $state<string>();
  const row = $derived(shelf.slice((word ? words.indexOf(word) + 1 : 0) * 5, (word ? words.indexOf(word) + 1 : 0) * 5 + 8));
  const less = $derived(['Slow', 'Confusing', 'Too long'].includes(word ?? ''));
</script>

<Back art={it.still} soft dark foot={false} />
<div class="page">
  <Stack gap="gap">
    <Stack gap="nest"><Text quiet>{it.kind === 'episode' ? `${it.title.name}, ${it.line}` : 'Movie'}</Text><Text as="h2" role="hero">{it.name} in one word</Text></Stack>
    <Stack across="wrap" gap="nest">{#each words as one (one)}<Button label={one} pressed={word === one} onclick={() => { word = word === one ? undefined : one; }} />{/each}</Stack>
    <Stack across gap="gap"><div class="stars"><Rating label="Your rating" bind:value={now.stars} /></div><Text quiet>{now.stars ? 'Kept with your word' : 'Stars too, if you like'}</Text></Stack>
  </Stack>
  <Stack gap="gap">
    <Swap id={word ?? ''} what={word ?? ''}>{#snippet children(said)}<Text as="h3" role="title">{said ? (less ? `Less ${said.toLowerCase()}, for next time` : `More ${said.toLowerCase()} things`) : 'Picked for you'}</Text>{/snippet}</Swap>
    <div class="row">{#each row as one (one.id)}<Card art={one.tall} name={one.name} onclick={() => {}} />{/each}</div>
  </Stack>
  <Next {now} />
</div>

<style>
  .page { position: absolute; inset: var(--top) 0 var(--space-edge) var(--space-edge); display: grid; align-content: space-between; gap: var(--space-gap); }
  .stars { zoom: 1.6; }
  .row { display: flex; gap: var(--space-gap); overflow: hidden; }
</style>
