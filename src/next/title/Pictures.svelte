<!-- Videos and images of one title in one row, where a segment says which. A press brings one up to the top, and the menu of an image says what else it can be. -->
<script lang="ts">
  import { Card, Cell, Divider, Section, Segmented } from 'coastal';
  import type { GalleryTarget } from '#lib/media/gallery.js';
  import type { Is } from '../page/sheet';
  import { slots, type Picture, type Video } from './gallery';
  let { one, onnear }: { one: Is<'pictures'>; onnear?: () => void } = $props();
  /** by hand: more than a wide screen shows, and as many again each time the end comes near */
  const MANY = 24;
  let shown = $state(MANY), asked = $state<string>();
  const { uses, here, onpick } = $derived(one), logos = $derived(one.sort === 'logo'), videos = $derived(one.clips?.all ?? []), both = $derived(videos.length > 0 && one.pictures.length > 0);
  const options = [{ value: 'videos', label: 'Videos' }, { value: 'images', label: 'Images' }], part = $derived(both && asked ? asked : videos.length ? 'videos' : 'images');
  const badges = (id: string) => (here === id ? [{ id: 'here', icon: 'eye' as const, bare: true, label: 'Shown at the top' }] : []);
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
    <Cell icon="link" label="Open the whole image" href={picture.whole} away />
  {/snippet}
  <Card shape={one.sort === 'poster' ? 'poster' : 'wide'} size={logos ? 'large' : 'card'} name={picture.name} logo={logos ? picture.art : undefined} art={logos ? picture.behind : picture.art} icon="image" {menu} badges={[...badges(picture.id), ...(one.sized && picture.size ? [{ id: 'size', label: picture.size }] : [])]} corners={{ 'top-left': ['size'], 'top-right': ['here'] }} onclick={() => onpick(picture.id)} />
{/snippet}

{#snippet video({ id, name, art, href }: Video)}
  {@const press = () => (href ? void window.open(href, '_blank', 'noopener') : one.clips!.onpick(id))}
  <Card shape="wide" caption {name} {art} icon="film" badges={badges(id)} corners={{ 'top-right': ['here'] }} action={{ icon: 'play', label: `Play ${name}`, onclick: press }} onpoint={(is) => { if (is && !href) one.clips!.onlook?.(id); }} onclick={press} />
{/snippet}
{#snippet end()}<Segmented label="Which media" {options} bind:value={() => part, (now) => (asked = now)} />{/snippet}

<Section title={one.name} href={part === 'images' ? one.href : undefined} end={both ? end : undefined} shown={part} size={logos ? 'large' : 'normal'} {onnear} onend={part === 'images' && one.pictures.length > shown ? () => (shown += MANY) : undefined}>
  {#snippet children(which)}{#if which === 'videos'}{#each videos as clip (clip.id)}{@render video(clip)}{/each}{:else}{#each one.pictures.slice(0, shown) as picture (picture.id)}{@render card(picture)}{/each}{/if}{/snippet}
</Section>
