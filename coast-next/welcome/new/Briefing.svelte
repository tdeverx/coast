<!--
  Concept piece, not in the kit: the briefing. Who it greets, how long you were away, and a sentence for each thing.
  It has the sidebar to itself, before what the sidebar always shows.
  Each time it opens it is told anew: the greeting first, then the sentences slowly, one after another.
-->
<script lang="ts">
  import { Stack, Text } from '../../../coastal';
  import { people } from '../../hub/people';
  import type { Hub } from '../../hub/sidebar.svelte';
  import { since } from '../list';
  import type { Welcome } from '../welcome.svelte';
  import Arrives from './Arrives.svelte';
  import Line from './Line.svelte';
  let { welcome, hub }: { welcome: Welcome; hub: Hub } = $props();
  const name = $derived(people.find(({ id }) => id === hub.me)!.name);
</script>

<Arrives><Stack>
  <div data-arrives><Stack gap="tight">
    <Text as="h1" role="long">Welcome back, {name}.</Text>
    <Text as="p" quiet>{since[welcome.away]}</Text>
  </Stack></div>
  <div role="list" aria-label="While you were away"><Stack>{#each welcome.stories as story (story.id)}<Line {story} {welcome} {hub} />{/each}</Stack></div>
</Stack></Arrives>
