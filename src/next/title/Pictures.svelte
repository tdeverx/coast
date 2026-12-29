<!-- Pictures of one title side by side, all of one sort. A press brings one up to the top, and its menu says what else it can be. -->
<script lang="ts">
  import { Card, Cell, Divider, Section } from 'coastal';
  import type { GalleryTarget } from '#lib/media/gallery.js';
  import type { Is } from '../page/sheet';
  import { slots, type Picture } from './gallery';
  let { one, onnear }: { one: Is<'pictures'>; onnear?: () => void } = $props();
  /** by hand: more than a wide screen shows, and as many again each time the end comes near */
  const MANY = 24;
  let shown = $state(MANY);
  const { uses, here, onpick } = $derived(one), logos = $derived(one.sort === 'logo');
</script>

{#snippet card(picture: Picture)}
  {#snippet places(target: GalleryTarget)}{#each slots as { slot, label } (slot)}<Cell icon="image" {label} disabled={uses!.busy} onclick={() => uses!.put(picture, target, slot)} />{/each}{/snippet}
  {#snippet admin()}
    {#each uses!.targets as target (target.id)}
      {#snippet put()}{@render places(target)}{/snippet}
      <Cell label={target.title} menu={put} />
    {/each}
  {/snippet}
  {#snippet only()}{@render places(uses!.targets[0]!)}{/snippet}
  {#snippet menu()}
    {#if uses}
      <Cell icon="user" label="Set as profile picture" disabled={uses.busy} onclick={() => uses.avatar(picture)} />
      <Cell icon="image" label="Set as profile background" disabled={uses.busy} onclick={() => uses.background(picture)} />
      <Divider />
      {#if uses.targets.length}<Cell icon="shield" label="Use for everyone as" menu={uses.targets.length > 1 ? admin : only} />{/if}
    {/if}
    <Cell icon="link" label="Open the whole picture" href={picture.whole} away />
  {/snippet}
  <Card shape={one.sort === 'poster' ? 'poster' : 'wide'} size={logos ? 'large' : 'card'} name={picture.name} logo={logos ? picture.art : undefined} art={logos ? picture.behind : picture.art} icon="image" {menu} badges={here === picture.id ? [{ id: 'here', icon: 'eye', bare: true, label: 'Shown at the top' }] : []} corners={{ 'top-right': ['here'] }} onclick={() => onpick(picture.id)} />
{/snippet}

<Section title={one.name} href={one.href} size={logos ? 'large' : 'normal'} steps {onnear} onend={one.pictures.length > shown ? () => (shown += MANY) : undefined}>
  {#each one.pictures.slice(0, shown) as picture (picture.id)}{@render card(picture)}{/each}
</Section>
