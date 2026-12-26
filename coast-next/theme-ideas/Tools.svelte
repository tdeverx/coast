<!-- What can be done with a theme beside picking it: one more of your own, another name, send it to someone, take one from someone, take it away. The same in every idea. -->
<script lang="ts">
  import { Button, Cell, Cells, Field, Stack } from '../../coastal';
  import type { Themes } from '../materials/themes.svelte';
  import { longest } from '../materials/themes';
  let { themes }: { themes: Themes } = $props();
  let copied = $state(false), asks = $state(false), wrong = $state(false), line = $state('');
  const copy = async () => { if (themes.now && await themes.copy(themes.now)) { copied = true; setTimeout(() => (copied = false), 1600); } };
  const take = (words: string) => { wrong = !themes.paste(words); if (!wrong) { asks = false; line = ''; } };
  const paste = async () => { try { const words = await navigator.clipboard.readText(); if (themes.paste(words)) return; } catch { /* asked for by hand below */ } asks = !asks; wrong = false; };
</script>

<Stack gap="nest">
  <Stack across gap="nest">
    <Button icon="plus" label="New" onclick={themes.add} />
    <Button icon={copied ? 'check' : 'copy'} bare label={copied ? 'Copied' : 'Copy this theme'} tone={copied ? 'success' : undefined} disabled={!themes.now} onclick={copy} />
    <Button icon="download" bare label="Paste a theme" pressed={asks} onclick={paste} />
    {#if themes.mine && themes.now}<Button icon="trash" bare danger label="Remove this theme" onclick={() => themes.remove(themes.now!)} />{/if}
  </Stack>
  {#if asks}<Cells label="Paste a theme" state={wrong ? 'wrong' : undefined} message={wrong ? 'That is not a theme.' : undefined}><Cell icon="download" label="Paste"><Field bind:value={line} placeholder="coast-theme:…" onchange={(words) => { if (words.startsWith('coast-theme:') && words.split(':').length >= 5) take(words); }} ondone={take} /></Cell></Cells>{/if}
  {#if themes.mine && themes.now}{#key themes.now.id}<Cells label="Name"><Cell icon="file" label="Name"><Field value={themes.now.name} length={longest} ondone={themes.rename} /></Cell></Cells>{/key}{/if}
</Stack>
