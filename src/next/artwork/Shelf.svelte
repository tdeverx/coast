<!-- Pictures to pick from for one of them, as the cards of a `Section` in the sidebar. How many pixels each one has stands on it, where that is known. -->
<script lang="ts">
  import { Card, Media } from 'coastal';
  import type { ArtworkSlot } from '#lib/media/artwork-choice.js';
  import type { GalleryAsset } from '#lib/media/gallery.js';
  import { picturesOf } from '../pictures';
  import { names, sizeSaid } from './choose';
  import type { Picking } from './picking.svelte';
  let { picking, of: slot, many }: {
    picking: Picking; of: ArtworkSlot;
    /** As many of them, after the automatic one and the one that was saved. */
    many: number;
  } = $props();
  const logo = $derived(slot === 'logo'), behind = $derived(picking.shown && picturesOf(picking.shown, true)[0]), best = $derived(picking.automatic(slot)), saved = $derived(picking.before(slot));
  const others = $derived(picking.options(slot).filter(({ id }) => id !== best?.id && id !== saved?.id));
  /** One picked from further on comes along, so what is picked is always in sight. */
  const rest = $derived(others.filter(({ id }, i) => i < many || id === picking.now[slot]));
</script>

{#snippet card(one: GalleryAsset | undefined, own: boolean, name: string)}
  {@const on = own ? !picking.now[slot] : picking.now[slot] === one?.id}
  {@const size = one && sizeSaid(one)}
  {#snippet drawn()}<Media shape="wide" {name} art={behind} logo={one?.url} />{/snippet}
  <Card shape={slot === 'primary' ? 'poster' : 'wide'} {name} icon="image" art={one?.image} picture={logo ? drawn : undefined}
    badges={[...(size ? [{ id: 'size', label: size }] : []), ...(own ? [{ id: 'own', icon: 'sparkle' as const, label: 'Automatic' }] : []), ...(on ? [{ id: 'on', icon: 'checkCircle' as const, label: 'Picked', bare: true, tone: 'success' as const }] : [])]}
    corners={{ 'top-left': ['size'], 'bottom-left': ['own'], 'bottom-right': ['on'] }} onclick={() => picking.pick(slot, own ? undefined : one?.id)} />
{/snippet}

{@render card(best, true, `${names[slot]}, automatic`)}
{#if saved}{@render card(saved, false, `${names[slot]}, saved`)}{/if}
{#each rest as one, i (one.id)}{@render card(one, false, `${names[slot]} ${i + 1}`)}{/each}
