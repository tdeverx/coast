<!--
  The comments on one thing, in its card: the feature row as a card, as wide as the page has room for, with the newest of what was said nested in it. You read what you have reached, and the rest waits further on.
  Comment, a press on something said and on the card's foot all lead to the same place: the sidebar with everything said about it, where you write at your place. On Friends the row has the thing's name. On that thing's own page it is only called Comments.
-->
<script lang="ts">
  import { Bubble, Button, Card, Cutout, Group, Heads, Section, Stack, Text } from '../../coastal';
  import { useCore } from '../core/core.svelte';
  import { YOU, artOf, faceOf, facesOf, nameOf, type Talk } from './data';
  import { useCompany } from './state.svelte';
  let { talk, bare = false }: { talk: Talk; /** On the page of what it is about. */ bare?: boolean } = $props();
  const core = useCore(), company = useCompany();
  /** by hand: as many as stand in a card as high as a panel, with where each was said */
  const FEW = 3;
  const { thing, who, where } = $derived(talk), name = $derived(nameOf(thing));
  const open = () => { if (thing.title) core.open(thing.title.id); else core.openWork(thing.work!.kind, thing.work!.id); };
  const read = () => company.comment(thing, talk);
  /** The newest few, still under where in it they were said. */
  const places = $derived.by(() => { const all = company.heard(thing, talk).flatMap(({ place, said }) => said.map((one) => ({ place, one }))).slice(-FEW); return [...Map.groupBy(all, ({ place }) => place)]; });
</script>

{#snippet says()}{#if bare}<Text role="title">Comments</Text>{:else}<Cutout text={name} art={artOf(thing)} onclick={open} />{/if}<Heads faces={facesOf(who)} /><Text quiet>{where}</Text>{/snippet}
{#snippet end()}<Button icon="chat" label="Comment" onclick={read} />{/snippet}
{#snippet nest()}
  <Stack gap="nest">
    {#each places as [place, lines] (place)}
      <Text quiet>{place}</Text>
      <Group down gap="nest">{#each lines as { one } (one.key)}<Bubble line={company.line(one)} you={faceOf(YOU)} onclick={read} />{/each}</Group>
    {/each}
  </Stack>
{/snippet}

<Section title={bare ? `Comments on ${name}` : name} {says} {end} list="whole">
  <Card across {name} shape="wide" size="large" logo={thing.title?.logo ?? undefined} art={thing.title?.large ?? artOf(thing)} leads={{ icon: 'info', label: 'Learn more' }} onclick={bare ? read : open} {nest} />
</Section>
