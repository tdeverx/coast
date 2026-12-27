<!-- The rows that go with a title or an episode: its season first, with the one you are at, and then the rest of what there is. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Card, Hero, Rows, Section, Segmented, Swap, Text, Unfolds } from '../../coastal';
  import Titled from '../card/Title.svelte';
  import { alike, pageOf } from '../title/library';
  import { nextOf } from '../title/pages';
  import { yoursOf, type Pick } from '../title/play';
  import Poster from '../title/Poster.svelte';
  import { useBar } from '../search/brain/bar.svelte';
  import type { Title } from '../search/brain/library';
  import { episodeOf, titleOf, type Going, type Step } from './going.svelte';
  import Doings from './Doings.svelte';
  import { leadOf } from './leads';
  let { step, going, brief = false, story = false, onplay }: {
    step: Step; going: Going;
    /** Only the first row. */
    brief?: boolean;
    /** What it is about in words, where the hero has no room for it or there is none. */
    story?: boolean;
    onplay: (title: Title, pick?: Pick, start?: boolean) => void;
  } = $props();
  const bar = useBar(), title = $derived(titleOf(step.id)), page = $derived(pageOf(step.id)!.page), seasons = $derived(page.seasons ?? []), at = $derived(episodeOf(step)), next = $derived(nextOf(seasons, yoursOf));
  let season = $state(untrack(() => at?.season.id ?? next?.season.id ?? seasons.at(-1)?.id ?? ''));
  // Another one in its place starts at its own.
  let was = untrack(() => step.id);
  $effect.pre(() => { const { id } = step; untrack(() => { if (id !== was || !seasons.some((one) => one.id === season)) season = at?.season.id ?? next?.season.id ?? seasons.at(-1)?.id ?? ''; was = id; }); });
  // What an episode does right here, in ways that keep its row in sight.
  const wide = $derived(step.episode ? undefined : going.wide(true)), aside = $derived(!step.episode && going.way.episode === 'side' && !!going.in('side'));
  const under = $derived.by(() => { const now = !step.episode && going.way.episode === 'under' ? going.in('under')?.steps.at(-1) : undefined; return now?.id === step.id ? now : undefined; });
  const like = $derived(alike(title)), words = $derived(leadOf(step).story);
  const save = (id: string) => { bar.later = bar.later.includes(id) ? bar.later.filter((one) => one !== id) : [...bar.later, id]; };
</script>

{#snippet choices()}<Segmented label="Season" options={seasons.map(({ id, name }) => ({ value: id, label: name }))} bind:value={season} />{/snippet}
{#snippet posters(list: Title[], name: string)}{#each list as one (one.id)}<Poster title={one} saved={bar.later.includes(one.id)} onopen={(id) => going.go(id, { row: list.map((item) => item.id), name })} onplay={(one, start) => onplay(one, undefined, start)} onsave={save} />{/each}{/snippet}

{#if story && words}<Section title="Story" list><Swap id={step.episode ?? step.id} what={words}>{#snippet children(words)}<Text as="p" role="read">{words}</Text>{/snippet}</Swap></Section>{/if}
{#snippet episodes()}
  <Section title="Episodes" {aside} open={wide?.id === step.id && wide.episode ? episodeOf(wide)?.at : undefined} shown={season} at={at?.season.id === season ? at.at : next?.season.id === season ? next.at : 0} end={seasons.length > 1 ? choices : undefined}>
    {#snippet children(which)}
      {@const now = seasons.find(({ id }) => id === which)}
      {#each now?.episodes ?? [] as one, i (one.id)}
        {#snippet card(large: boolean)}<Titled guide {large} caption={!large} kind="episode" here={[step.episode, under?.episode].includes(one.id)} title={{ id: one.id, name: one.name, wide: one.art ?? '', tall: '', line: `Episode ${i + 1}`, out: one.out, facts: one.facts }} onopen={() => going.go(step.id, { episode: one.id, widens: true })} onplay={(start) => onplay(title, { season: now!, at: i }, start)} />{/snippet}
        {#if going.way.episode === 'row'}<Swap fit what={wide?.episode === one.id ? 'wide' : 'small'}>{#snippet children(now)}{@render card(now === 'wide')}{/snippet}</Swap>{:else}{@render card(false)}{/if}
      {/each}
    {/snippet}
  </Section>
{/snippet}
{#if seasons.length}
  {#if going.way.episode === 'under'}
    <Unfolds id={under?.episode} what={under} row={episodes}>{#snippet children(one, here)}
      {#snippet does()}<Doings step={one} {going} shut {onplay} />{/snippet}
      <Hero place="across" titles={[leadOf(one)]} covered={!here} actions={does} />
    {/snippet}</Unfolds>
  {:else}{@render episodes()}{/if}
{/if}
{#if !brief || !seasons.length}
  {#if !step.episode && !brief && page.friends?.length}<Section title="Friends" list {aside}>{#each page.friends.slice(0, 3) as friend (friend.id)}<Rows label={friend.title} notes={[friend]} />{/each}</Section>{/if}
  {#if !brief && page.people?.length}<Section title="Cast and crew" {aside}>{#each page.people as { name, as, art } (name)}<Card shape="circle" caption {name} line={as} {art} />{/each}</Section>{/if}
  {#if !step.episode && like.length}<Section title="More like this" {aside}>{@render posters(like, 'More like this')}</Section>{/if}
{/if}
