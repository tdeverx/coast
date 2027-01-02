<script lang="ts">
  import { afterNavigate, goto } from '$app/navigation';
  import { page } from '$app/state';
  import Artwork from '../../../../../../next/artwork/Artwork.svelte';
  let name = $state(''), from = $state<string>();
  const id = $derived(page.params.id ?? '');
  // The way out goes back to where someone came from, and to the title for who came by its address.
  afterNavigate((now) => { if (now.from && now.from.url.pathname !== location.pathname) from = now.from.url.pathname + now.from.url.search; });
</script>

<svelte:head><title>{name ? `Artwork of ${name} · Coast` : 'Coast'}</title></svelte:head>
{#key id}<Artwork {id} onname={(now) => (name = now)} onback={() => void goto(from ?? `/media/${id}`)} />{/key}
