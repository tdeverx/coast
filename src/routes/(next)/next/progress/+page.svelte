<script lang="ts">
  import { page } from '$app/state';
  import NotYet from '../../../../next/NotYet.svelte';
  import All from '../../../../next/progress/All.svelte';
  import { alone, kindOf, typeOf } from '../../../../next/progress/views';
  import { useBar } from '../../../../next/search/bar.svelte';
  const bar = useBar(), asked = $derived(typeOf(page.url.searchParams.get('kind'))), type = $derived(alone(asked) ? asked : 'all');
  const there = $derived(type === 'all' ? page.data.capabilities.screen : bar.places.some((place) => place.type === kindOf[type].kind));
</script>

<svelte:head><title>Progress · Coast</title></svelte:head>
<!-- How far somebody else is has no page here yet. -->
{#if there && !page.url.searchParams.has('username')}{#key `${page.data.user?.id} ${type}`}<All {type} />{/key}{:else}<NotYet />{/if}
