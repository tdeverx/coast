<!--
  Concept piece, not in the kit: the briefing. Who it greets, how long you were away, and a sentence for each thing.
  Both forms are this one piece. On the whole screen it says all of it. In the sidebar it starts with the first few and leads to the rest.
  Each time it opens it is told anew: the greeting first, then the sentences slowly, one after another.
-->
<script lang="ts">
  import { Button, Stack, Text } from '../../../coastal';
  import { people } from '../../hub/people';
  import { useMotion } from '../../../coastal/materials/linked.svelte';
  import type { Hub } from '../../hub/sidebar.svelte';
  import { since } from '../list';
  import type { Welcome } from '../welcome.svelte';
  import Line from './Line.svelte';
  let { welcome, hub, large = false, at = $bindable(0) }: { welcome: Welcome; hub: Hub; /** For the whole screen. */ large?: boolean; /** Which one is read, counted from 0. */ at?: number } = $props();
  const { focus } = useMotion();
  /** It comes a moment after what it stands in, so it arrives in its own time and not in that of the sidebar. */
  let told = $state(false);
  $effect(() => { let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => { told = true; }); }); return () => cancelAnimationFrame(frame); });
  /** by hand: as many as leave room for the rest of the sidebar */
  const few = 3;
  const shown = $derived(large ? welcome.stories : welcome.stories.slice(0, few)), more = $derived(welcome.stories.length - shown.length);
  const name = $derived(people.find(({ id }) => id === hub.me)!.name);
</script>

<div class="briefing" {@attach focus(() => told, 'refocus', { rows: true })}><Stack gap={large ? 'section' : 'gap'}>
  <div data-arrives><Stack gap={large ? 'gap' : 'tight'}>
    <Text as="h1" role={large ? 'hero' : 'long'}>Welcome back, {name}.</Text>
    <Text as="p" role={large ? 'title' : 'body'} quiet>{since[welcome.away]}</Text>
  </Stack></div>
  <div class="lines" class:large role="list" aria-label="While you were away">
    {#each shown as story, i (story.id)}<Line {story} {welcome} {hub} {large} onread={() => { at = i; }} />{/each}
  </div>
  <div data-arrives><Stack across="wrap" gap="nest">
    {#if large}<Button tinted label="Go to Coast" onclick={welcome.done} /><Button label="Keep it in the sidebar" onclick={() => welcome.show('side')} />
    {:else}<Button size="small" icon="fullscreen" label={more ? `${more} more` : 'Full screen'} onclick={() => welcome.show('full')} /><Button size="small" icon="check" label="Done" onclick={welcome.done} />{/if}
  </Stack></div>
</Stack></div>

<style>
  .briefing { opacity: 0; visibility: hidden; }
  .lines { display: grid; gap: var(--space-gap); }
  .large { gap: var(--space-section); }
</style>
