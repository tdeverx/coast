<!-- What comes next, small: its picture, why it is next, its name, and the button that starts it, with the time that is left. For every idea in which it is not the main thing. -->
<script lang="ts">
  import { Button, Stack, Text } from '../../../coastal';
  import type { Now } from './now.svelte';
  import Pic from './Pic.svelte';
  let { now, bare = false }: { now: Now; /** Without its picture. */ bare?: boolean } = $props();
  const next = $derived(now.it.next);
</script>

<div class="next" class:bare>
  {#if !bare}<div class="art"><Pic art={next.title.wide} /></div>{/if}
  <Stack gap="tight"><Text role="small" quiet>{next.why}</Text><Text lines={1}>{next.title.kind === 'show' ? next.name : next.title.name}</Text><Text role="small" quiet counts>{now.starts}</Text></Stack>
  <Button material="clear" icon="play" label="Play now" onclick={now.again} />
</div>

<style>
  .next { display: grid; grid-template-columns: var(--width-half) minmax(0, 1fr) auto; align-items: center; gap: var(--space-gap); max-width: calc(var(--size-panel) + var(--width-half)); }
  .bare { grid-template-columns: minmax(0, 1fr) auto; max-width: var(--size-panel); }
</style>
