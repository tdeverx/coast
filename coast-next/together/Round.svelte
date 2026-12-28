<!--
  What friends said about one thing, each where in it they said it: an episode, a minute, a chapter, an hour. You read what you have reached, and the rest waits further on.
  On Friends it has the thing's name and picture. On that thing's own page it is only the words.
-->
<script lang="ts">
  import { Bubble, Button, Card, Cutout, Group, Heads, Section, Stack, Text, type ChatLine } from '../../coastal';
  import { useCore } from '../core/core.svelte';
  import { YOU, artOf, faceOf, facesOf, nameOf, type Said, type Talk } from './data';
  import { useCompany } from './state.svelte';
  let { talk, bare = false }: { talk: Talk; /** On the page of what it is about. */ bare?: boolean } = $props();
  const core = useCore(), company = useCompany();
  let wants = $state(false);
  const { thing, who, where, hidden, till, ahead } = $derived(talk), name = $derived(nameOf(thing));
  const open = () => { if (thing.title) core.open(thing.title.id); else core.openWork(thing.work!.kind, thing.work!.id); };
  /** In the order it happens in it, with what you said yourself where you are, and what waits only for whoever asks. */
  const all = $derived([...talk.lines, ...company.said.filter(({ id }) => id === thing.id).reverse(), ...(wants && ahead ? [ahead] : [])]);
  const places = $derived([...Map.groupBy(all, (one) => one.where)]);
  const lineOf = (one: Said): ChatLine => ({ id: one.key, text: one.says ?? one.did, from: one.who[0] === YOU ? undefined : faceOf(one.who[0]!), signs: company.signs(one) });
  const told = (one: Said) => { const many = company.answers(one).length; return many ? `, ${many} ${many === 1 ? 'answer' : 'answers'}` : ''; };
  const read = (one: Said) => { company.close(); company.talk = one; core.hub = true; };
</script>

{#snippet says()}{#if bare}<Text role="title">Friends</Text>{:else}<Cutout text={name} art={artOf(thing)} onclick={open} />{/if}<Heads faces={facesOf(who)} />{/snippet}
{#snippet end()}<Text quiet>{where}</Text>{/snippet}
{#snippet words()}
  <Stack>
    {#each places as [place, lines] (place)}
      <Stack gap="nest">
        <Text quiet>{place}{lines.length === 1 ? told(lines[0]!) : ''}</Text>
        <Group down gap="gap">{#each lines as one (one.key)}<Bubble line={lineOf(one)} you={faceOf(YOU)} onclick={() => read(one)} />{/each}</Group>
      </Stack>
    {/each}
    <Stack across="wrap"><Button icon="chat" label="Say something" onclick={() => { company.close(); company.saying = thing; core.hub = true; }} />{#if hidden}<Button material="none" icon={wants ? 'eye' : 'eyeOff'} label={wants ? 'Shown anyway' : `${hidden} more, ${till}`} pressed={wants} onclick={() => (wants = !wants)} />{/if}</Stack>
  </Stack>
{/snippet}

{#if bare}<Section title={`Friends on ${name}`} {says} {end} list="whole">{@render words()}</Section>
{:else}<Section title={name} {says} {end} size="large">
  <Card {name} shape="wide" size="large" logo={thing.title?.logo ?? undefined} art={thing.title?.large ?? artOf(thing)} leads={{ icon: 'info', label: 'Learn more' }} onclick={open} />
  {@render words()}
</Section>{/if}
