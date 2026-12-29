<!--
  Concept piece, not in the kit: a name in a sentence, with its face or its picture before it. It opens who or what it is.
  Its picture answers like every picture does: it lifts and gets a tint. The words stay in their sentence, and step back while they are held down.
-->
<script lang="ts">
  import Avatar from '../../../coastal/elements/Avatar.svelte';
  import Media from '../../../coastal/elements/Media.svelte';
  import { inkOf, useAnswer } from '../../../coastal/materials/answer.svelte';
  import { useWhole } from '../../../coastal/materials/whole.svelte';
  import { Text } from '../../../coastal';
  let { text, art, round = false, read = true, onclick }: { text: string; art?: string; /** Someone. */ round?: boolean; /** Its sentence is the one that is read. */ read?: boolean; onclick: () => void } = $props();
  const answer = useAnswer(() => true, () => false), whole = useWhole(() => true, undefined, () => !!answer.steps);
</script>

<button type="button" data-ink={inkOf(answer.steps) === 'press' ? 'press' : read || answer.steps ? 'whole' : 'over'} data-corner {@attach answer.watch} {onclick}><span class="picture" class:round data-corner={round ? undefined : ''} aria-hidden="true" {@attach whole}>{#if round}<Avatar name={text} {art} size="fill" />{:else}<Media {art} name="" shape="wide" size="fill" />{/if}<span class="tint" data-tint data-answer={answer.steps}></span></span><Text role="title">{text}</Text></button>

<style>
  /* One word of the sentence: it goes on to the next line with its picture, and its middle is that of the words. */
  button { --high: var(--size-icon-large); --outer-corner: var(--space-nest); --corner: var(--outer-corner); --side: var(--high); display: inline-flex; align-items: center; gap: var(--space-nest); max-width: 100%; height: var(--line); vertical-align: top; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; pointer-events: auto; }
  .picture { --corner: var(--outer-corner); --side: var(--high); position: relative; flex: none; width: calc(var(--high) * var(--shape-wide)); height: var(--high); overflow: hidden; }
  .round { width: var(--high); border-radius: var(--radius-round); }
  .tint { position: absolute; inset: 0; }
</style>
