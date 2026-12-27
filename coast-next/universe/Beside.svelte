<!-- 3. One title has the whole screen, and the whole order stands beside it. Pointing at another brings that one up. -->
<script lang="ts">
  import { Hero, Page, screen, type Featured } from '../../coastal';
  import Does from './Does.svelte';
  import Order from './Order.svelte';
  import type { Verse } from './universe.svelte';
  let { verse }: { verse: Verse } = $props();
  const title = $derived(verse.at ?? verse.next);
</script>

{#snippet actions(_: Featured)}<Does {verse} {title} />{/snippet}
{#snippet hero()}<Hero full={!screen.narrow} titles={[verse.featured(title, { path: title === verse.next ? 'You are here' : undefined })]} {actions} />{/snippet}

{#if screen.narrow}<Page {hero}><Order {verse} /></Page>{:else}<Page {hero} aside />{/if}
