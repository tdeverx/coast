<!-- A page the new interface has no version of yet. The address is right, and the classic interface still has it. -->
<script lang="ts">
  import { Button, Hero, Page } from 'coastal';
</script>

{#snippet hero()}
  <Hero full titles={[{ id: 'soon', name: 'This page isn’t here yet', story: 'It’s still being built. Classic Coast has it meanwhile.', sky: 'dusk' }]}>
    {#snippet actions()}<Button material="clear" icon="left" label="Classic Coast" href="/classic" />{/snippet}
  </Hero>
{/snippet}
<Page {hero} />
