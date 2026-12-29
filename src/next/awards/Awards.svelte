<!-- The award studio of Backstage: a canvas like that of an automation, with one of the eight awards on it. Its options stand in the sidebar. Only for an admin, which whoever draws it sees to. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { Button, Empty, Page, Section, Stack, screen } from 'coastal';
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
  // Both are for as long as this is the page, and the next one may be there before this has gone.
  $effect(() => { const mine = corner; hub.corner = mine; return () => { if (hub.corner === mine) { hub.corner = undefined; hub.canvas = false; } }; });
  $effect(() => { if (hub.corner === corner) hub.canvas = flat && !screen.narrow; });
  /** The way out, along with the menu: first what is open over it, then this. */
  const onkeydown = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented && !hub.open && !whole && !(event.target instanceof Element && event.target.closest('input, textarea, [role=menu], [role=dialog]'))) onback(); };
</script>

<svelte:window {onkeydown} />

{#snippet corner()}<Stack across="wrap"><Button icon="left" label="Back" onclick={onback} />{#if may}<Button icon="sliders" label="Options" pressed={beside} onclick={flip} />{/if}</Stack>{/snippet}
{#snippet closed()}<Empty sky="fog" title="Not open to you" line="The owner decides which parts of the server an admin sees." />{/snippet}
{#snippet hero()}<Award {lab} {set} open={hub.open} onset={(to) => { if (to) set = true; else hub.close(); }} onbeside={(to) => (hub.beside = to)} onclose={() => (set = false)} onwhole={(to) => (whole = to)} onflat={(to) => (flat = to)} />{/snippet}
{#if may}<Page {hero} />{:else}<Page><Section title="Award studio" list instead={closed}>{''}</Section></Page>{/if}
