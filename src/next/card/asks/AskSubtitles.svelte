<!-- Looking for subtitles before something plays. The short way is in the menu itself, and both read the same ones. -->
<script lang="ts">
  import { Button, Dialog } from 'coastal';
  import FindSubtitles from './FindSubtitles.svelte';
  import type { Subtitles } from './subtitles.svelte';
  let { subtitles, name, tongue, onclose }: { subtitles: Subtitles; name: string; /** The language to start in. Without one, the one from your settings. */ tongue?: string; onclose: () => void } = $props();
  let open = $state(true);
</script>

<Dialog bind:open wide title="Find subtitles" message={[name, subtitles.version].filter(Boolean).join(', ')} {onclose}>
  <FindSubtitles {subtitles} {tongue} material="fill" />
  {#snippet actions()}<Button tinted label="Done" onclick={() => (open = false)} />{/snippet}
</Dialog>
