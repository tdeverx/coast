<script lang="ts">
  import { untrack } from 'svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import Icon from '#lib/ui/components/Icon.svelte';
  import InlineField from '#lib/ui/components/InlineField.svelte';
  import MediaCard from '#lib/ui/components/MediaCard.svelte';
  import SegmentedControl from '#lib/ui/components/SegmentedControl.svelte';
  import { avatarPacks, type ProfileArtwork } from '#lib/auth/home-profile.js';

  let { current, scrollRoot, onselect }: {
    current?: ProfileArtwork; scrollRoot?: HTMLDivElement; onselect: (artwork?: ProfileArtwork) => void;
  } = $props();

  const initialPack = untrack(() => avatarPacks.find(option => option.artwork.some(artwork => artwork.image === current?.image)) ?? avatarPacks[0]);
  let pack = $state(initialPack.value);
  let packCarousel = $state<ReturnType<typeof SegmentedControl>>();
  let search = $state('');
  let visibleArtwork = $state(initialPack.batchSize);
  const artworkPack = $derived(avatarPacks.find(option => option.value === pack) ?? avatarPacks[0]);
  const matches = $derived(artworkPack.artwork.filter(artwork => artwork.name.toLowerCase().includes(search.trim().toLowerCase())));
  const results = $derived(matches.slice(0, visibleArtwork));

  function selectPack(value: string) {
    const selectedPack = avatarPacks.find(option => option.value === value) ?? avatarPacks[0];
    pack = selectedPack.value;
    search = '';
    visibleArtwork = selectedPack.batchSize;
    scrollRoot?.scrollTo({ top: 0 });
  }

  function loadMoreArtwork(node: HTMLElement) {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting && node.isConnected) visibleArtwork += artworkPack.batchSize;
    }, { root: scrollRoot, rootMargin: '140px 0px' });
    observer.observe(node);
    return { destroy: () => observer.disconnect() };
  }
</script>

<div class="pack-selector">
  <AuthSurface anchor><Button size="segment" icon="arrowLeft" label="Previous pack" onclick={() => packCarousel?.step(-1)} /></AuthSurface>
  <SegmentedControl paged label="Avatar pack" bind:this={packCarousel} value={pack} options={avatarPacks} onchange={selectPack} />
  <AuthSurface anchor><Button size="segment" icon="arrow" label="Next pack" onclick={() => packCarousel?.step(1)} /></AuthSurface>
</div>
<div class="artwork-search">
  <AuthSurface>
    <InlineField label="Search artwork" icon="search">
      <input type="search" placeholder="Search artwork" bind:value={search} oninput={() => visibleArtwork = artworkPack.batchSize} />
    </InlineField>
  </AuthSurface>
  {#if current}
    <AuthSurface anchor>
      <Button size="segment" icon="close" label="Remove artwork" title="Remove artwork" onclick={() => onselect()} />
    </AuthSurface>
  {/if}
</div>
{#if results.length}
  <div class="avatar-grid" role="group" aria-label="Preset avatars">
    {#each results as artwork (artwork.image)}
      <div class="avatar-tile">
        <MediaCard item={{ id: artwork.image, kind: 'person', title: artwork.name, poster: artwork.image, href: null }}
          shape="circle" artworkSelection={{ select: () => onselect(artwork), selected: current?.image === artwork.image }} />
        {#if current?.image === artwork.image}<span class="selected-avatar" aria-hidden="true"><Icon name="check" size={14} /></span>{/if}
      </div>
    {/each}
  </div>
  {#if results.length < matches.length}
    {#key pack + ":" + visibleArtwork + ":" + matches.length}<div class="artwork-sentinel" aria-hidden="true" use:loadMoreArtwork></div>{/key}
  {/if}
  <p class="settings-field-help"><a href="https://github.com/cedev-1/jellyfin-avatars" target="_blank" rel="noreferrer">Jellyfin Avatar Packs on GitHub</a></p>
{:else}<p class="settings-field-help">No artwork found.</p>{/if}

<style>
  .pack-selector { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: var(--auth-action-gap); }
  .artwork-search { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: var(--auth-action-gap); }
  .avatar-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    justify-items: center;
    gap: calc(2 * var(--auth-action-gap)) var(--auth-gap);
    padding: var(--auth-action-gap) var(--auth-gap) var(--auth-gap);
  }
  .avatar-tile { position: relative; inline-size: min(100%, calc(4 * var(--gutter))); }
  .selected-avatar { position: absolute; inset-inline-end: 5%; inset-block-end: 5%; display: grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; background: var(--surface); pointer-events: none; }
  .artwork-sentinel { block-size: 1px; }
</style>
