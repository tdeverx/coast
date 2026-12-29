<!-- What people said, on the title's own page: what each place gave it, then friends, then everyone else. A press opens all of it beside the page. -->
<script lang="ts">
  import { Button, Heads, Quote, Section, Text } from 'coastal';
  import type { Word } from '#lib/social/words.js';
  import { useHub } from '../hub/hub.svelte';
  import { about, type Piece } from './model';
  import { face, faces, friendsGave, placeOf, waitingFor } from './words';
  let { piece, onnear }: { piece: Extract<Piece, { as: 'quotes' }>; onnear?: () => void } = $props();
  const hub = useHub();
  const { title, own, words, waiting = 0, scores = [], outside = [] } = $derived(piece);
  const reviews = $derived(piece.of === 'reviews'), topic = $derived(about(title)), gave = $derived(reviews ? friendsGave(words) : undefined);
  const read = (word: Word) => hub.talk(reviews ? { view: 'review', title: topic, reviewId: word.id } : { view: 'comments', title: topic });
</script>

{#snippet says()}
  <Text role="title">{reviews ? 'Reviews' : 'Comments'}</Text>
  {#if !reviews && words.length}<Heads faces={faces(words)} />{/if}
  {#if waiting}<Text quiet>{waitingFor(waiting)}</Text>{/if}
{/snippet}
{#snippet write()}
  {#if reviews}<Button icon="star" label={words.some((word) => word.mine) ? 'Your review' : 'Review'} onclick={() => hub.talk({ view: 'write', title: topic })} />
  {:else}<Button icon="chat" label="Comment" onclick={() => hub.talk({ view: 'comments', title: topic })} />{/if}
{/snippet}
<Section title={`${reviews ? 'Reviews of' : 'Comments on'} ${title.name}`} {says} end={own ? write : undefined} {onnear}>
  {#if gave}<Quote from={{ name: 'Friends' }} score={gave.score} art={title.wide || title.tall} line={gave.line} />{/if}
  {#each scores as one (one.from.name)}<Quote {...one} />{/each}
  {#each words as word (word.id)}
    <Quote from={face(word)} stars={word.stars ?? undefined} over={reviews ? undefined : placeOf(word.place)} waits={word.sealed || !word.body}
      words={word.body ?? (word.sealed ? 'The words wait until you finish it' : 'No words')} onclick={() => read(word)} />
  {/each}
  {#each outside as said (said.id)}
    <Quote from={said.from} stars={said.stars} verdict={said.verdict} words={said.words} waits={said.hidden} onclick={() => hub.talk({ view: 'outside', title: topic, said })} />
  {/each}
</Section>
