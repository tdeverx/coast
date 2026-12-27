<!-- 4. The universe is one long film. Every phase is a chapter, every title a frame, and the line at the foot goes through all of it. -->
<script lang="ts">
  import { Frames, Hero, Page, type Featured } from '../../coastal';
  import Does from './Does.svelte';
  import Titled from './Titled.svelte';
  import type { Verse } from './universe.svelte';
  let { verse }: { verse: Verse } = $props();
  const title = $derived(verse.at && verse.line.includes(verse.at) ? verse.at : verse.next);
</script>

{#snippet actions(_: Featured)}<Does {verse} {title} />{/snippet}
{#snippet row()}<Frames label="Every title" items={verse.line} key={({ id }) => id} above bind:at={() => verse.line.indexOf(title), (at) => (verse.at = verse.line[at])}>{#snippet children(one, middle, bring)}<Titled {verse} title={one} size="small" aside={!middle} onopen={middle ? undefined : bring} />{/snippet}</Frames>{/snippet}
{#snippet hero()}<Hero place="across" full titles={[verse.featured(title, { path: title === verse.next ? 'You are here' : verse.when(title) })]} {actions} {row} />{/snippet}

<Page {hero} />
