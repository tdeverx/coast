<!--
  A name in a `Sentence`, with its face or its picture before it. It opens who or what it is.
  Its picture answers like every picture does: it lifts and gets a tint. The words stay in their sentence, and step back while they are held down.
-->
<script lang="ts">
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import { useWhole } from '../materials/whole.svelte';
  import Avatar from './Avatar.svelte';
  import Media from './Media.svelte';
  import type { Mentioned } from './sentence';
  import Text from './Text.svelte';
  let { it, read = true }: {
    it: Mentioned;
    /** Its sentence is the one that is read. */
    read?: boolean;
  } = $props();
  const answer = useAnswer(() => !!it.open, () => false), whole = useWhole(() => true, undefined, () => !!answer.steps);
  const ink = $derived(inkOf(answer.steps) === 'press' ? 'press' : read || answer.steps ? 'whole' : 'over');
</script>

<button type="button" disabled={!it.open} data-ink={ink} data-corner {@attach answer.watch} onclick={it.open}>{#if it.someone || it.art}<span class="picture" class:round={it.someone} data-corner={it.someone ? undefined : ''} aria-hidden="true" {@attach whole}>{#if it.someone}<Avatar name={it.name} art={it.art} size="fill" />{:else}<Media art={it.art} name="" shape="wide" size="fill" />{/if}<span class="tint" data-tint data-answer={answer.steps}></span></span>{/if}<Text role="title">{it.name}</Text></button>

<style>
  /* Its picture stays within the line, with a little left over, so it never touches the one on the next.
     One word of the sentence: it goes on to the next line with its picture, and its middle is that of the words. */
  button { --high: calc(1lh - var(--space-tight)); --outer-corner: var(--space-nest); --corner: var(--outer-corner); --side: var(--high); display: inline-flex; align-items: center; gap: var(--space-tight); max-width: 100%; height: 1lh; vertical-align: top; padding: 0; font: var(--text-title); border: 0; background: none; color: inherit; cursor: pointer; pointer-events: auto; }
  button:disabled { cursor: default; }
  .picture { --corner: var(--outer-corner); --side: var(--high); position: relative; flex: none; width: calc(var(--high) * var(--shape-wide)); height: var(--high); overflow: hidden; }
  .round { width: var(--high); border-radius: var(--radius-round); }
  .tint { position: absolute; inset: 0; }
</style>
