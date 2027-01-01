<!-- A few messages in the feature card. Only people whose words the reader can see have a face here. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { Bubble, Button, Card, Cutout, Group, Heads, Section, Stack, Text } from 'coastal';
  import { useHub } from '../hub/hub.svelte';
  import type { Snippet } from 'svelte';
  import { about, type Round, type RoundIn } from './model';
  import { face, faces, lineOf, placeOf, waitingFor } from './words';
  let { round, club, does, onnear }: { round: Round; /** In a club the card is there before anything was said, and leads to what its members say. */ club?: RoundIn; /** What else can be done with it, beside what it leads to. */ does?: Snippet; onnear?: () => void } = $props();
  const hub = useHub();
  const { title, words, waiting } = $derived(round);
  const preview = $derived(words.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 1));
  const places = (above: boolean) => [...Map.groupBy(above ? preview : words, word => placeOf(word.place))];
  const read = () => (club ? club.read() : hub.talk({ view: 'comments', title: about(title) }));
  const open = () => void goto(title.href);
</script>

{#snippet says()}
  <Cutout text={title.name} art={title.wide || title.tall} onclick={open} />
  {#if words.length}<Heads faces={faces(words)} />{/if}
  {#if waiting}<Text quiet>{club?.waits ?? waitingFor(waiting)}</Text>{/if}
{/snippet}
{#snippet end()}<Button icon="chat" label="Comment" onclick={read} />{/snippet}
{#snippet nest(above: boolean)}
  <Stack gap="nest" end={!above}>
    {#each places(above) as [place, lines] (place)}
      <Text quiet>{place}</Text>
      <Group down end={!above} gap="nest">
        {#each lines as word (word.id)}<Bubble line={lineOf(word)} at={above ? 'left' : 'right'} lines={above ? 3 : 2} you={face(word)} onclick={read} />{/each}
      </Group>
    {/each}
  </Stack>
{/snippet}
<Section title={title.name} {says} end={club ? undefined : end} list="whole" {onnear}>
  {#if words.length || club}
    <Card across name={title.name} shape="wide" size="large" logo={title.item?.logo ?? undefined} art={title.wides}
      leads={club ? { icon: 'chat', label: words.length ? 'Everything said' : 'Comment' } : { icon: 'info', label: 'Learn more' }} onclick={club ? read : open} nest={words.length ? nest : undefined} {does} />
  {/if}
</Section>
