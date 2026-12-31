<!-- The award studio of Backstage: a canvas like that of an automation, with one of the eight awards on it. Its options stand in the sidebar. Only for an admin, which whoever draws it sees to. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { Section, screen } from 'coastal';
  import CanvasPage from '../CanvasPage.svelte';
  import Trouble from '../Trouble.svelte';
  import { levelOf, openAreas } from '#lib/auth/admin-areas.js';
  import { useHub } from '../hub/hub.svelte';
  import { useWhole } from '../whole.svelte';
  import Award from './Award.svelte';
  import { Lab } from './lab.svelte';
  import { Tmdb } from './tmdb.svelte';
  let { onback }: { /** Out of it. */ onback: () => void } = $props();
  const hub = useHub(), me = $derived(hub.user()), may = $derived(levelOf(me, me?.areas ?? openAreas, 'server') !== 'hidden'), lab = new Lab(new Tmdb());
  /** Its options are there from the start, where there is room for both. */
  let set = $state(untrack(() => !screen.narrow)), whole = $state.raw<Snippet>(), flat = $state(false);
  const beside = $derived(set && hub.open && !hub.place);
  const flip = () => { if (beside) return hub.close(); if (set) { hub.home(); hub.open = true; } else set = true; };
  useWhole(() => whole);
</script>

{#snippet closed()}<Trouble stage="closed" />{/snippet}
{#snippet hero()}<Award {lab} {set} open={hub.open} onset={(to) => { if (to) set = true; else hub.close(); }} onbeside={(to) => (hub.beside = to)} onclose={() => (set = false)} onwhole={(to) => (whole = to)} onflat={(to) => (flat = to)} />{/snippet}
{#if may}<CanvasPage {flat} options={{ icon: 'sliders', label: 'Options', on: beside, onclick: flip }} held={!!whole} {onback} {hero} />
{:else}<CanvasPage flat={false} {onback}><Section title="Award studio" list instead={closed}>{''}</Section></CanvasPage>{/if}
