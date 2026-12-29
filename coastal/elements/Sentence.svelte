<!--
  One sentence, with the names in it as faces and pictures, and what can be done about it. The one that is read has all of the ink.
  In the others the words step back, and the names, which is what is pressed, less so. Once it says something else, that takes its place and what is under it closes up.
-->
<script lang="ts">
  import Stack from '../layout/Stack.svelte';
  import Swap from '../materials/Swap.svelte';
  import Button from './Button.svelte';
  import Mention from './Mention.svelte';
  import { spoken, type Told } from './sentence';
  import Text from './Text.svelte';
  let { told, read = true }: {
    told: Told;
    /** It is the one that is read right now. */
    read?: boolean;
  } = $props();
</script>

<Swap fit="high" id={spoken(told)} what={told}>{#snippet children({ words, actions })}
  <Stack gap="nest">
    <p>{#each words as word, i (i)}{#if typeof word === 'string'}<Text role="title" quiet={!read}>{word}</Text>{:else}<Mention it={word} {read} />{/if}{/each}</p>
    {#if actions?.length}<Stack across="wrap" gap="nest">{#each actions as { text, icon, tone, run } (text)}{@const yes = tone === 'success'}<Button size="small" tinted={yes} tone={yes ? tone : undefined} icon={yes ? icon : undefined} label={text} onclick={run} />{/each}</Stack>{/if}
  </Stack>
{/snippet}</Swap>

<style>
  p { margin: 0; font: var(--text-title); letter-spacing: var(--tracking-tight); text-wrap: pretty; }
  /* The words between the names run on in one sentence. */
  p > :global(.text) { display: inline; }
</style>
