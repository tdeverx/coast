<!-- Concept piece, not in the kit: a name in a sentence, with its face or its picture before it. As large as the sentence, and it opens who or what it is. -->
<script lang="ts">
  import Media from '../../../coastal/elements/Media.svelte';
  import { useAnswer } from '../../../coastal/materials/answer.svelte';
  let { text, art, round = false, large = false, onclick }: { text: string; art?: string; /** Someone. */ round?: boolean; large?: boolean; onclick: () => void } = $props();
  const answer = useAnswer(() => true, () => false);
</script>

<button type="button" class:large class:round data-answer={answer.steps} {@attach answer.watch} {onclick}><span class="picture"><Media {art} name={round ? text : ''} shape={round ? 'circle' : 'wide'} size="fill" /></span>{text}</button>

<style>
  button { --high: var(--size-icon); --outer-corner: var(--space-tight); display: inline; padding: 0; border: 0; background: none; color: inherit; font: inherit; letter-spacing: var(--tracking-tight); cursor: pointer; pointer-events: auto; text-decoration: underline transparent; text-decoration-thickness: var(--size-line); text-underline-offset: var(--space-tight); transition: color var(--motion); }
  .large { --high: var(--size-icon-large); }
  button:is([data-answer='1'], [data-answer='3']) { text-decoration-color: currentColor; }
  /* It stands on the line like a letter, a little lower than the words, so its middle is theirs. */
  .picture { display: inline-block; vertical-align: middle; width: calc(var(--high) * var(--shape-wide)); height: var(--high); margin-inline-end: var(--space-tight); margin-block: calc(-1 * var(--space-tight)); translate: 0 calc(-1 * var(--size-line)); }
  .round .picture { width: var(--high); }
  .large .picture { margin-inline-end: var(--space-nest); }
</style>
