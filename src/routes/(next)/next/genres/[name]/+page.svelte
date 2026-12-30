<script lang="ts">
  import { page } from '$app/state';
  import { topicAt } from '#lib/topics.js';
  import Genre from '../../../../../next/genres/Genre.svelte';
  import { genre } from '../../../../../next/genres/sheet.svelte';
  import Sheet from '../../../../../next/page/Sheet.svelte';
  const name = $derived(topicAt(page.params.name ?? '', page.url.searchParams));
</script>

<svelte:head><title>{name} · Coast</title></svelte:head>
{#key name}{#if page.url.searchParams.get('view') === 'library'}<Genre {name} />{:else}<Sheet fill={genre(name)} />{/if}{/key}
