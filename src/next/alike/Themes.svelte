<!-- A tug of war over your themes: each is pulled to whoever likes it more. The one that is pressed shows its titles under it. -->
<script lang="ts">
  import { Cutout, Section, Stack, Text, Tug, type Face } from 'coastal';
  import type { Alike } from '#lib/profile/alike.js';
  import type { Known } from '../card/known.svelte';
  import Title from '../card/Title.svelte';
  import { shownOf } from '../titles';
  import { eitherGave, meansOf, pullsOf, sideOf } from './words';
  let { themes, you, them, known }: Pick<Alike, 'themes'> & { you: Face; them: Face; known: Known } = $props();
  let near = $state<string>(), picked = $state<string>();
  const all = $derived(pullsOf(themes).map((one) => { const { wide, tall } = shownOf(one.titles[0]!.item); return { ...one, id: one.name, art: wide || tall }; }));
  const shown = $derived(all.find(({ id }) => id === near)), open = $derived(all.find(({ id }) => id === picked) ?? all[0]!);
</script>

{#snippet named()}<Text role="title">{shown?.name ?? 'Tug of war'}</Text><Text quiet>{shown ? meansOf(shown, them.name) : `Left is more you, right is more ${them.name}`}</Text>{/snippet}
{#snippet says()}<Cutout text={open.name} art={open.art} /><Text quiet>{sideOf(open, them.name)}</Text>{/snippet}
<Stack gap="section">
  <Section title="Tug of war" says={named} list="whole"><Tug left={you} right={them} {all} label={`Your themes, from you to ${them.name}`} bind:near onpick={(id) => { picked = id; }} /></Section>
  <Section title={open.name} {says} shown={open.id}>{#snippet children(id)}{#each all.find((one) => one.id === id)?.titles ?? [] as one (one.item.id)}<Title title={{ ...shownOf(one.item), line: eitherGave(one, them.name) }} {known} />{/each}{/snippet}</Section>
</Stack>
