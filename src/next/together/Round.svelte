<!-- A few messages in the feature card. Only people whose words the reader can see have a face here. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { Bubble, Button, Card, Cutout, Group, Heads, Section, Stack, Text } from 'coastal';
  import { useHub } from '../hub/hub.svelte';
  import { about, type Round } from './model';
  import { face, faces, lineOf, placeOf, waitingFor } from './words';
  let { round, onnear }: { round: Round; onnear?: () => void } = $props();
  const hub = useHub();
  const { title, bare, words, waiting } = $derived(round);
  const preview = $derived(words.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 1));
  const places = (above: boolean) => [...Map.groupBy(above ? preview : words, word => placeOf(word.place))];
  const read = () => hub.talk({ view: 'comments', title: about(title) });
  const open = () => void goto(title.href);
</script>

{#snippet says()}
  {#if bare}<Text role="title">Comments</Text>{:else}<Cutout text={title.name} art={title.wide || title.tall} onclick={open} />{/if}
  {#if words.length}<Heads faces={faces(words)} />{/if}
  {#if waiting}<Text quiet>{waitingFor(waiting)}</Text>{/if}
{/snippet}
{#snippet end()}<Button icon="chat" label="Comment" onclick={read} />{/snippet}
{#snippet nest(above: boolean)}
  <Stack gap="nest">
    {#each places(above) as [place, lines] (place)}
      <Text quiet>{place}</Text>
      <Group down gap="nest">
        {#each lines as word (word.id)}<Bubble line={lineOf(word)} lines={above ? 3 : 2} you={face(word)} onclick={read} />{/each}
      </Group>
    {/each}
  </Stack>
{/snippet}
<Section title={bare ? `Comments on ${title.name}` : title.name} {says} {end} list="whole" {onnear}>
  {#if words.length}
    <Card across name={title.name} shape="wide" size="large" logo={title.item?.logo ?? undefined} art={title.wides}
      leads={bare ? { icon: 'chat', label: 'Comments' } : { icon: 'info', label: 'Learn more' }} onclick={bare ? read : open} {nest} />
  {/if}
</Section>
