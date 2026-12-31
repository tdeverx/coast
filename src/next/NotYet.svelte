<!-- An address without a page here. Either the new interface has no version of it yet, and the classic one still does, or there is no such page at all. -->
<script lang="ts">
  import { page } from '$app/state';
  import { Button, Hero, Page } from 'coastal';
  import Lost from './Lost.svelte';
  import { passing, whileEmpty } from './empty.svelte';
  import { inClassic } from './places';
  // A profile in someone's home follows the interface of that home, so it can't go to the classic one.
  const there = $derived(!page.data.user?.access?.libraryOnly && inClassic(page.url));
  // The server answers this address, not the app, so the browser has to ask for it.
  const classic = () => location.assign(`/classic?to=${encodeURIComponent(location.pathname + location.search)}`);
  // An address that opens in the sidebar has no page of its own and none is missing: the one that goes behind it is on its way.
  whileEmpty(() => passing.is);
</script>

{#snippet hero()}
  {#if there}
    <Hero full titles={[{ id: 'soon', name: 'This page isn’t here yet', story: 'It’s still being built. Classic Coast has it meanwhile.', sky: 'dusk' }]}>
      {#snippet actions()}<Button material="clear" icon="left" label="Classic Coast" onclick={classic} />{/snippet}
    </Hero>
  {:else}<Lost stage="gone" />{/if}
{/snippet}
<Page hero={passing.is ? undefined : hero} />
