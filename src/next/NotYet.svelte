<!-- A page the new interface has no version of yet. The address is right, and the classic interface still has it. -->
<script lang="ts">
  import { Button, Hero, Page } from 'coastal';
  // The server answers this address, not the app, so the browser has to ask for it.
  const classic = () => location.assign(`/classic?to=${encodeURIComponent(location.pathname + location.search)}`);
</script>

{#snippet hero()}
  <Hero full titles={[{ id: 'soon', name: 'This page isn’t here yet', story: 'It’s still being built. Classic Coast has it meanwhile.', sky: 'dusk' }]}>
    {#snippet actions()}<Button material="clear" icon="left" label="Classic Coast" onclick={classic} />{/snippet}
  </Hero>
{/snippet}
<Page {hero} />
