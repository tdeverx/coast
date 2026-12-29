<!-- Parties for later in the sidebar: the steps of a new one, and the page of one everyone is asked to. -->
<script lang="ts">
  import type { Hub } from '../hub/hub.svelte';
  import { isStep } from './draft.svelte';
  import One from './One.svelte';
  import Plan from './Plan.svelte';
  let { hub, at }: { hub: Hub; /** A step, or `party:` with its id. */ at: string } = $props();
  const { planning, going } = $derived(hub), party = $derived(isStep(at) ? undefined : planning.of(at.split(':')[1]!)), draft = $derived(planning.draft);
</script>

{#if party}<One {party} {planning} {going} />
{:else if draft && isStep(at)}<Plan {draft} {planning} step={at} onfind={() => { if (at === 'what') draft.finding = true; else hub.at = [...hub.at.slice(0, hub.at.findIndex(isStep)), 'how', 'who', 'what']; }} />{/if}
