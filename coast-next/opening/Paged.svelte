<!-- A title as a page of its own. An episode comes up at the top of it, and the page goes up to that. -->
<script lang="ts">
  import { Hero, Page, screen } from '../../coastal';
  import type { Title } from '../search/brain/library';
  import type { Pick } from '../title/play';
  import Doings from './Doings.svelte';
  import type { Going, Step } from './going.svelte';
  import { leadOf } from './leads';
  import Rest from './Rest.svelte';
  let { step, going, covered, onplay }: { step: Step; going: Going; covered: boolean; onplay: (title: Title, pick?: Pick, start?: boolean) => void } = $props();
  let page = $state<Page>();
  $effect(() => { if (step.episode) page?.top(); });
</script>

{#snippet actions()}<Doings {step} {going} {onplay} />{/snippet}
{#snippet hero()}<Hero titles={[leadOf(step)]} {covered} {actions} />{/snippet}
<Page {hero} bind:this={page}><Rest {step} {going} story={screen.narrow} {onplay} /></Page>
