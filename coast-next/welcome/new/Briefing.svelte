<!--
  Concept piece, not in the kit: the briefing. Who it greets, how long you were away, and a sentence for each thing.
  It has the sidebar to itself, before what the sidebar always shows.
  Each time it opens it is told anew: the greeting first, then the sentences slowly, one after another.
-->
<script lang="ts">
  import { Stack, Text } from '../../../coastal';
  import { people } from '../../hub/people';
  import { useMotion } from '../../../coastal/materials/linked.svelte';
  import type { Hub } from '../../hub/sidebar.svelte';
  import { since } from '../list';
  import type { Welcome } from '../welcome.svelte';
  import Line from './Line.svelte';
  let { welcome, hub }: { welcome: Welcome; hub: Hub } = $props();
  const { focus } = useMotion();
  /** It comes a moment after what it stands in, so it arrives in its own time and not in that of the sidebar. */
  let told = $state(false);
  $effect(() => { let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => { told = true; }); }); return () => cancelAnimationFrame(frame); });
  const name = $derived(people.find(({ id }) => id === hub.me)!.name);
</script>

<div class="briefing" {@attach focus(() => told, 'refocus', { rows: true })}><Stack gap="gap">
  <div data-arrives><Stack gap="tight">
    <Text as="h1" role="long">Welcome back, {name}.</Text>
    <Text as="p" quiet>{since[welcome.away]}</Text>
  </Stack></div>
  <div class="lines" role="list" aria-label="While you were away">{#each welcome.stories as story (story.id)}<Line {story} {welcome} {hub} />{/each}</div>
</Stack></div>

<style>
  .briefing { opacity: 0; visibility: hidden; }
  .lines { display: grid; gap: var(--space-gap); }
</style>
