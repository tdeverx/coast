<!-- One place on the line: everything your stars are this far apart on. The one there is most to say about stands large, with what both of you said, and the rest in a row under it. -->
<script lang="ts">
  import { goto } from '$app/navigation';
  import { Bubble, Card, Group, Section, Stack, type Face } from 'coastal';
  import type { Alike } from '#lib/profile/alike.js';
  import type { Known } from '../card/known.svelte';
  import Title from '../card/Title.svelte';
  import { iconOf } from '../pictures';
  import { shownOf } from '../titles';
  import { bothGave, nameOf, saidOf } from './words';
  let { apart, titles, you, them, known }: Alike['apart'][number] & { you: Face; them: Face; known: Known } = $props();
  const first = $derived(titles[0]!), rest = $derived(titles.slice(1)), title = $derived(shownOf(first.item));
</script>

{#snippet nest(above: boolean)}<Stack gap="nest" end={!above}>
  <Group down end={!above} gap="nest">
    <Bubble line={{ id: 'you', text: saidOf(first.you, first.words.you) }} at={above ? 'left' : 'right'} lines={2} {you} />
    <Bubble line={{ id: 'them', text: saidOf(first.them, first.words.them), from: them }} at={above ? 'left' : 'right'} lines={2} {you} />
  </Group>
</Stack>{/snippet}
<Stack gap="section">
  <Section title={nameOf(apart, first, them.name)} list="whole"><Card across size="large" shape="wide" name={title.name} logo={first.item.logo ?? undefined} icon={iconOf(title.kind)} art={title.wides} leads={{ icon: 'info', label: 'Learn more' }} onclick={() => void goto(title.href)} {nest} /></Section>
  {#if rest.length}<Section title={apart ? 'As far apart' : 'And these, to the half star'}>{#each rest as one (one.item.id)}<Title title={{ ...shownOf(one.item), line: bothGave(one, them.name) }} {known} />{/each}</Section>{/if}
</Stack>
