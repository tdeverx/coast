<!--
  Concept piece, not in the kit: the briefing. Who it greets, how long you were away, and a sentence for each thing.
  Both forms are this one piece. On the whole screen it says all of it. In the sidebar it starts with the first few and leads to the rest.
-->
<script lang="ts">
  import { Button, Stack, Text } from '../../../coastal';
  import { people } from '../../hub/people';
  import type { Hub } from '../../hub/sidebar.svelte';
  import { since } from '../list';
  import type { Welcome } from '../welcome.svelte';
  import Line from './Line.svelte';
  let { welcome, hub, large = false, at = $bindable(0) }: { welcome: Welcome; hub: Hub; /** For the whole screen. */ large?: boolean; /** Which one is read, counted from 0. */ at?: number } = $props();
  /** by hand: as many as leave room for the rest of the sidebar */
  const few = 3;
  const shown = $derived(large ? welcome.stories : welcome.stories.slice(0, few)), more = $derived(welcome.stories.length - shown.length);
  const name = $derived(people.find(({ id }) => id === hub.me)!.name);
</script>

<Stack gap={large ? 'section' : 'gap'}>
  <Stack gap={large ? 'gap' : 'tight'}>
    <Text as="h1" role={large ? 'hero' : 'long'}>Welcome back, {name}.</Text>
    <Text as="p" role={large ? 'title' : 'body'} quiet>{since[welcome.away]}</Text>
  </Stack>
  <div class="lines" class:large role="list" aria-label="While you were away">
    {#each shown as story, i (story.id)}<Line {story} {welcome} {hub} {large} on={i === at} onread={() => { at = i; }} />{/each}
  </div>
  <Stack across="wrap" gap="nest">
    {#if large}<Button tinted label="Go to Coast" onclick={welcome.done} /><Button label="Keep it in the sidebar" onclick={() => welcome.show('side')} />
    {:else}<Button size="small" icon="fullscreen" label={more ? `${more} more` : 'Full screen'} onclick={() => welcome.show('full')} /><Button size="small" icon="check" label="Done" onclick={welcome.done} />{/if}
  </Stack>
</Stack>

<style>
  .lines { display: grid; gap: var(--space-gap); }
  .large { gap: var(--space-section); }
</style>
