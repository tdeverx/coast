<!-- Back through time, a row for each stretch of it: days first, then longer and longer. For everyone together, or for one person all the way to where they began. -->
<script lang="ts">
  import { Lazy, Rank, Section } from '../../coastal';
  import { artOf, back, byDay, feed, type Did, type Stretch, type Thing } from './data';
  import One from './One.svelte';
  let { who }: { /** One person, or everyone. */ who?: string } = $props();
  const all = $derived<Stretch[]>(who ? back(who) : byDay(feed).map(({ place, label, things }) => ({ key: place, title: label, parts: [{ place, things }] })));
  const whose = (one: Thing) => (who ? [] : (one as Did).who);
</script>

<Lazy label="Back in time" gap="section" items={all} key={({ key }) => key} kind={() => 'stretch'}>{#snippet children({ title, parts })}
  <Section {title} steps>{#each parts as { place, label, things } (place)}{#each things as one, i (one.id)}{#if i}<One {one} who={whose(one)} />{:else}<Rank {place} {label} art={artOf(one)}><One {one} who={whose(one)} /></Rank>{/if}{/each}{/each}</Section>
{/snippet}</Lazy>
