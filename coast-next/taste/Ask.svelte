<!-- 4. One question at a time, with what each answer does to the suggestions under it. -->
<script lang="ts">
  import { Button, Card, Page, Section, Stack, Swap, Text, screen } from '../../coastal';
  import { answers, artOf, every, faceOf, say, type Taste } from './taste.svelte';
  import type { Said } from './weigh';
  let { taste }: { taste: Taste } = $props();
  let at = $state(0);
  // The ones that say most come first: a genre, a theme, then who made it.
  const order = every.toSorted((a, b) => (every.indexOf(a) % 12) - (every.indexOf(b) % 12)); // by hand: as many as each group has
  const trait = $derived(order[at % order.length]!), picks = $derived(taste.picks.slice(0, 12));
  const answer = (how?: Said) => { if (how) taste.tell(trait, how); at += 1; };
</script>

<Page>
  <Section title="How about this?" alone list="whole"><Stack center>
    <Swap id={trait} what={trait}>{#snippet children(one)}<Stack center gap="nest"><Card size="alone" name={say(one)} art={faceOf(one)} /><Text as="h2" role="hero">{say(one)}</Text></Stack>{/snippet}</Swap>
    <Stack across="wrap" center>{#each [...answers].reverse() as { value, label, icon } (value)}<Button icon={screen.phone ? undefined : icon} {label} pressed={taste.person.said[trait] === value} onclick={() => answer(value)} />{/each}</Stack>
    <Stack across center>{#if at}<Button material="none" icon="left" label="Back" onclick={() => (at -= 1)} />{/if}<Button material="none" icon="right" label="Skip" onclick={() => answer()} /></Stack>
  </Stack></Section>
  {#if picks.length}<Section title="For you so far">{#each picks as { movie, match } (movie.id)}<Card name={movie.name} art={artOf(movie.id)} caption line={`${match.score}% match`} />{/each}</Section>{/if}
</Page>
