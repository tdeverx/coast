<!-- A theme to send to a friend, and a place for one they sent. -->
<script lang="ts">
  import { Cell, Cells, Field } from '../../coastal';
  import type { Themes } from './themes.svelte';
  let { themes, onadd }: { themes: Themes; /** One was pasted, and it is in use. */ onadd?: () => void } = $props();
  let words = $state(''), done: string | undefined = $state();
  const now = $derived(themes.now), did = $derived(!!now && done === now.id), wrong = $derived(!!words.trim());
  // A theme is there at once. Whatever stays in the field was not one.
  const put = (next: string) => { words = next; if (themes.paste(next)) { words = ''; onadd?.(); } };
</script>

<Cells label="Copy and paste" state={wrong ? 'wrong' : undefined} message={wrong ? 'That isn’t a theme from Coast.' : undefined}>
  <Cell icon={did ? 'check' : 'copy'} label={did ? 'Copied' : 'Copy this theme'} disabled={!now} onclick={async () => { if (now && await themes.copy(now)) done = now.id; }} />
  <Cell icon="link" label="Paste one"><Field placeholder="coast-theme" bind:value={() => words, put} /></Cell>
</Cells>
