<!-- Every genre, theme, studio and maker as a poster. The answer on top goes for each one that is pressed, and pressing it again takes that back. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, Card, Hero, Page, Section, Segmented, Waiting } from 'coastal';
  import type { Said } from '#lib/social/taste-said.js';
  import { shownOf } from '../titles';
  import Answers from './Answers.svelte';
  import { answerOf, answers, taste, type What } from './taste.svelte';
  onMount(() => void taste.load());
  let brush = $state('2');
  const options = answers.map(({ value, label, icon }) => ({ value: String(value), label, icon }));
  const press = (what: What) => { const how = Number(brush) as Said; taste.tell(what, taste.how(what.trait) === how ? undefined : how); };
  const badges = (how?: Said) => { if (!how) return []; const { label, icon } = answerOf(how); return [{ id: 'said', label, icon, on: true }]; };
  const groups = $derived(taste.all?.groups ?? []), away = $derived(taste.failed && !taste.all), bare = $derived(!!taste.all && !groups.length);
</script>

{#snippet waiting()}<Waiting caption />{/snippet}
{#snippet hero()}
  {#if away}<Hero full titles={[{ id: 'taste-away', name: 'This didn’t load', story: 'Coast did not answer.', sky: 'fog' }]}>{#snippet actions()}<Button material="clear" icon="retry" label="Try again" onclick={() => void taste.load()} />{/snippet}</Hero>
  {:else}<Hero full titles={[{ id: 'taste-none', name: 'Nothing to pick from yet', story: 'Once there are titles in Coast, what they are about stands here.', sky: 'clear' }]} />{/if}
{/snippet}

<Page hero={away || bare ? hero : undefined}>
  {#if !away && !bare}
    {#snippet end()}<Segmented label="What a press says" {options} bind:value={brush} />{/snippet}
    {#each groups as { name, all }, i (name)}
      <Section title={name} list="cards" end={i ? undefined : end}>{#each all as one (one.trait)}
        {#snippet menu()}<Answers what={one} />{/snippet}
        <Card name={one.name} art={one.face && shownOf(one.face).talls} icon="sparkle" caption badges={badges(taste.how(one.trait))} corners={{ 'top-left': ['said'] }} {menu} onclick={() => press(one)} />
      {/each}</Section>
    {:else}<Section title="Your taste" list="cards" instead={waiting}>{''}</Section>{/each}
  {/if}
</Page>
