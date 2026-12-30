<!-- Puts Coast on this device as an app of its own. Nothing stands here where it is one already, or where the browser can't. -->
<script lang="ts">
  import { Button, Cell, Cells, Dialog } from 'coastal';
  import { install } from '../../install.svelte';
  let { line }: { /** Why, where more than the app itself waits for it. */ line?: string } = $props();
  let how = $state<'home' | 'dock'>('home'), open = $state(false);
  const press = () => { if (install.way === 'asks') void install.ask(); else if (install.way) { how = install.way; open = true; } };
</script>

{#if install.way}<Cell icon="download" label="Install Coast" {line} long opens={install.way !== 'asks'} onclick={press} />{/if}

<Dialog bind:open title="Install Coast" message={how === 'home' ? 'It gets an icon next to your other apps. You sign in there once more.' : 'It gets a window and an icon of its own. You may have to sign in there once more.'}>
  <Cells material="fill" label="How">
    {#if how === 'home'}
      <Cell icon="share" label="Press Share" line="It may be behind the button with three dots" long />
      <Cell icon="plus" label="Add to Home Screen" line="Scroll down if you don’t see it" long />
      <Cell icon="check" label="Add" line="Leave Open as Web App on" long />
    {:else}
      <Cell icon="menu" label="Open the File menu" line="At the top of the screen" long />
      <Cell icon="plus" label="Add to Dock" />
      <Cell icon="check" label="Add" />
    {/if}
  </Cells>
  {#snippet actions()}<Button label="Close" onclick={() => (open = false)} />{/snippet}
</Dialog>
