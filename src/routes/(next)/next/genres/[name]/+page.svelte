<script lang="ts">
  import { page } from '$app/state';
  import Genre from '../../../../../next/genres/Genre.svelte';
</script>

<svelte:head><title>{page.params.name} · Coast</title></svelte:head>
{#key page.params.name}<Genre name={page.params.name ?? ''} />{/key}
