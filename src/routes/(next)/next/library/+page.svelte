<script lang="ts">
  import { page } from '$app/state';
  import Library from '../../../../next/library/Library.svelte';
  import NotYet from '../../../../next/NotYet.svelte';
  import { useBar } from '../../../../next/search/bar.svelte';
  const bar = useBar();
  let name = $state<string>();
  /** Only the people in one title. While someone goes on to another page the address is no longer about them, and it stays the one it was. */
  let last: string | undefined;
  const title = $derived.by(() => (page.url.pathname === '/library' ? (last = page.url.searchParams.get('in') || undefined) : last));
</script>

<svelte:head><title>{bar.here ? `${bar.here.id === 'people' && name || bar.here.name} · Coast` : 'Coast'}</title></svelte:head>
<!-- What someone looks at in the library of somebody else has no page here yet. -->
{#if bar.here && !page.url.searchParams.has('username')}{#key bar.here.id}<Library place={bar.here} {title} onname={(now) => (name = now)} />{/key}{:else}<NotYet />{/if}
