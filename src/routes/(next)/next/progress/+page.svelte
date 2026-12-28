<script lang="ts">
  import { page } from '$app/state';
  import NotYet from '../../../../next/NotYet.svelte';
  import All from '../../../../next/progress/All.svelte';
</script>

<svelte:head><title>Progress · Coast</title></svelte:head>
<!-- How far somebody else is has no page here yet. -->
{#if page.data.capabilities.screen && !page.url.searchParams.has('username')}{#key page.data.user?.id}<All />{/key}{:else}<NotYet />{/if}
