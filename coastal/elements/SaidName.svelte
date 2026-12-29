<!-- A name in a sentence of an `About`. It is bright, so it stands out of the words round it, and where it leads somewhere a line comes under it once it is pointed at. -->
<script lang="ts">
  import { inkOf, useAnswer } from '../materials/answer.svelte';
  import Text from './Text.svelte';
  let { text, href, onclick }: {
    text: string;
    /** Leads to a page about it. */
    href?: string;
    /** Opens something right here. */
    onclick?: () => void;
  } = $props();
  const answer = useAnswer(() => !!href || !!onclick, () => false), ink = $derived(answer.steps ? inkOf(answer.steps) : 'whole');
</script>

{#if href}<a class:over={answer.steps} {href} data-ink={ink} {@attach answer.watch}><Text inline>{text}</Text></a>
{:else if onclick}<button class:over={answer.steps} type="button" {onclick} data-ink={ink} {@attach answer.watch}><Text inline>{text}</Text></button>
{:else}<Text inline>{text}</Text>{/if}

<style>
  a, button { display: inline; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: inherit; text-decoration: none; cursor: pointer; pointer-events: auto; }
  .over { text-decoration: underline; text-decoration-thickness: var(--size-line); text-underline-offset: var(--space-tight); }
</style>
