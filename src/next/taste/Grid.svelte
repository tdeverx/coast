<!-- All genres, themes, studios or people someone can have a taste for, as cards on a page in the sidebar. Pressed, one asks what they think of it. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Button, Card, Empty, Section, Stack, Waiting } from 'coastal';
  import Answers from './Answers.svelte';
  import { answerOf, signOf, taste } from './taste.svelte';
  import { exceptSays, faceOf, groupOf } from './words';
  let { of }: { /** Which of the groups, see `groups`. */ of: string } = $props();
  onMount(() => { if (!taste.all) void taste.load(); });
  const all = $derived(taste.all), group = $derived(all && groupOf(all, of));
  const saysOf = (trait: string) => { const how = taste.how(trait as Parameters<typeof taste.how>[0]); return how && { ...answerOf(how), except: exceptSays(all?.said.find((one) => one.trait === trait)?.except) }; };
</script>

{#if group}
  <Section title={group.name} list="cards" size="large" alone>{#each group.all as one (one.trait)}{@const said = saysOf(one.trait)}
    {#snippet menu()}<Answers what={one} />{/snippet}
    <Card name={one.name} art={faceOf(one)} icon={signOf(one.trait)} caption line={one.picks ? 'Choose a person' : said?.except} badges={said ? [{ id: 'said', label: said.label, icon: said.icon, on: true }] : []} corners={{ 'top-left': ['said'] }} {menu} />
  {/each}</Section>
{:else}<Stack>
  {#if all}<Empty icon="sparkle" title="Nothing to pick from yet" />
  {:else if taste.failed}<Empty sky="fog" title="This didn’t load" line="Coast did not answer."><Button material="clear" icon="retry" label="Try again" onclick={() => void taste.load()} /></Empty>
  {:else}<Waiting as="tiles" />{/if}
</Stack>{/if}
