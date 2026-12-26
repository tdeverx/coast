<!-- Picking a theme, in five looks to compare, and how subtitles look. The whole app changes along. -->
<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { Button, Cells, Picker, Stack, Words } from '../../coastal';
  import { Studio, type Beside } from '../../coastal/studio';
  import type { Hub } from '../hub/sidebar.svelte';
  import Looks from '../theme-looks/Looks.svelte';
  import { grounds } from './grounds';
  import Said from './Said.svelte';
  import { wordingOf } from './said';
  let { hub, about = $bindable(), onbeside, onclose }: {
    hub: Hub;
    /** Subtitles have the page to themselves, over a film. */
    about?: 'words';
    onbeside: (beside: Beside | undefined) => void;
    onclose?: () => void;
  } = $props();
  let ground = $state('warm');
  const art = $derived(grounds.find(({ value }) => value === ground)!.art);
  /** The looks have all of the page, and what subtitles can be set to stands in the side. */
  onMount(async () => { await tick(); if (!about) hub.open = false; });
  const words = () => { about = 'words'; hub.open = true; };
  const back = async () => { about = undefined; await tick(); hub.open = false; };
</script>

{#snippet shown()}<Cells label="Shown on"><Picker icon="image" label="Shown on" options={grounds.map(({ value, label }) => ({ value, label }))} bind:value={() => ground, (to) => { ground = to as string; }} /></Cells>{/snippet}
{#snippet wording()}<Stack><Button icon="left" label="Themes" onclick={back} /><Said settings={hub.settings} />{@render shown()}</Stack>{/snippet}

{#if about}<Studio id="words" title="Subtitles" full low {art} open={hub.open} {onbeside} onclose={() => { about = undefined; }} options={wording}>{#snippet children()}<Words {...wordingOf(hub.settings.now)}>{'You said it only lit when someone was coming home.\nThen someone is.'}</Words>{/snippet}</Studio>
{:else}<Looks themes={hub.themes} aside={hub.open} onwords={words} {onclose} />{/if}
