<!-- Choosing the artwork of a title for everyone, on a page that is one canvas, like an automation and the award studio. Only for an admin who may change titles. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { page } from '$app/state';
  import { Section, Segmented, screen } from 'coastal';
  import CanvasPage from '../CanvasPage.svelte';
  import { canOf } from '../card/menu/can';
  import { useHub } from '../hub/hub.svelte';
  import Lost from '../Lost.svelte';
  import Trouble from '../Trouble.svelte';
  import Choosing from './Choosing.svelte';
  import type { Place } from './choose';
  import { Picking } from './picking.svelte';
  let { id, onname, onback }: { id: string; /** Hears what the title is called, for the name of the tab. */ onname?: (name: string) => void; /** Out of it. */ onback: () => void } = $props();
  const hub = useHub(), may = $derived(canOf(page.data).titles), picking = untrack(() => new Picking(id));
  $effect(() => { if (may) untrack(picking.ask); return picking.stop; });
  $effect(() => { const { name } = picking; if (name) untrack(() => onname?.(name)); });
  /** The pictures are there from the start, where there is room for both. */
  let set = $state(untrack(() => !screen.narrow));
  const beside = $derived(set && hub.open && !hub.place), ready = $derived(picking.stage === 'ready' && !!picking.shown);
  const flip = () => { if (beside) return hub.close(); if (set) { hub.home(); hub.open = true; } else set = true; };
</script>

{#snippet tools()}{#if ready}<Segmented label="Where it shows" options={picking.places} bind:value={() => picking.place, (to) => { picking.place = to as Place; }} />{/if}{/snippet}
{#snippet hero()}{#if ready}<Choosing {picking} {set} open={hub.open} onbeside={(to) => (hub.beside = to)} onclose={() => (set = false)} />{:else}<Lost full stage={picking.stage === 'ready' ? 'loading' : picking.stage} what="title" onretry={picking.again} />{/if}{/snippet}
{#snippet closed()}<Trouble stage="closed" />{/snippet}
{#if may}<CanvasPage flat={false} options={{ icon: 'image', label: 'Artwork', on: beside, onclick: flip }} {tools} {onback} {hero} />
{:else}<CanvasPage flat={false} {onback}><Section title="Artwork" list instead={closed}>{''}</Section></CanvasPage>{/if}
