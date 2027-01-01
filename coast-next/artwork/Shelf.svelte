<!-- Pictures to pick from for one slot, as the cards of a `Section` in the sidebar. How many pixels each one has stands on it. -->
<script lang="ts">
  import { Card, Media } from '../../coastal';
  import { artOf, names, type Option, type Picking, type Slot } from './picking.svelte';
  let { picking, of: slot, options, automatic = false, roomy = false }: {
    picking: Picking; of: Slot; options: Option[];
    /** The first is the one Coast picks itself. */
    automatic?: boolean;
    /** The cards are as large as on a page, so all of it fits on a poster. */
    roomy?: boolean;
  } = $props();
  const logo = $derived(slot === 'logo'), behind = $derived(artOf(picking.of('background'))), best = $derived(picking.automatic(slot));
  /** A small poster has room for how high it is, and its shape says the rest. */
  const size = ({ w, h }: Option) => (slot === 'poster' && !roomy ? `${h} px` : `${w} × ${h}`);
</script>

{#snippet card(one: Option, own: boolean, name: string)}
  {@const on = own ? !picking.now[slot] : picking.now[slot] === one.id}
  {#snippet drawn()}<Media shape="wide" {name} art={behind} logo={artOf(one)} />{/snippet}
  <Card shape={slot === 'poster' ? 'poster' : 'wide'} {name} art={artOf(one)} picture={logo ? drawn : undefined}
    badges={[{ id: 'size', label: size(one) }, ...(own ? [{ id: 'own', icon: 'sparkle' as const, label: 'Automatic', bare: slot === 'poster' && !roomy }] : []), ...(on ? [{ id: 'on', icon: 'checkCircle' as const, label: 'Picked', bare: true, tone: 'success' as const }] : [])]}
    corners={{ 'top-left': ['size'], 'bottom-left': ['own'], 'bottom-right': ['on'] }} onclick={() => picking.pick(slot, own ? undefined : one.id)} />
{/snippet}

{#if automatic && best}{@render card(best, true, `${names[slot]}, automatic`)}{/if}
{#each options.filter((one) => one !== best) as one, i (one.id)}{@render card(one, false, `${names[slot]} ${i + 2}`)}{/each}
