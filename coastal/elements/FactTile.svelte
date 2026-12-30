<!-- One thing that is always true of something, in a small square: what it is on top, and what it is for this one at the foot. Pressed, it leads to all there is with the same. -->
<script lang="ts">
  import { useAnswer } from '../materials/answer.svelte';
  import { isBig, type FactContent } from './about';
  import Icon from './Icon.svelte';
  import Text from './Text.svelte';
  let { icon, label, value = '', href, away = false, onclick, control, fills = false }: FactContent & {
    /** As large as what it stands in, in place of a square of its own size. */
    fills?: boolean;
  } = $props();
  /** How wide the square is inside, and the longest word of the value as large as a title. */
  let room = $state(0), word = $state(0);
  const big = $derived(isBig(value)), fits = $derived(!word || !room || word <= room);
  const live = $derived(!!href || !!onclick), answer = useAnswer(() => live, () => false), says = $derived([label, value].filter(Boolean).join(', '));
</script>

<div class="fact" class:fills data-corner data-answer={answer.steps || undefined}>
  {#if href}<a data-hit data-tint data-corner aria-label={says} {href} target={away ? '_blank' : undefined} rel={away ? 'noreferrer' : undefined} {@attach answer.watch}></a>
  {:else if onclick}<button data-hit data-tint data-corner type="button" aria-label={says} {onclick} {@attach answer.watch}></button>{/if}
  <div class="inside" bind:clientWidth={room}>
    <span class="what"><Icon name={icon} size="small" /><Text role="small" quiet lines={1}>{label}</Text></span>
    <!-- by hand: 3 lines is what a square has room for -->
    {#if control}{@render control()}{:else}<span class="value"><Text role={big && fits ? 'title' : 'body'} lines={3}>{value}</Text></span>{#if big}<span class="word" aria-hidden="true" bind:offsetWidth={word}><Text role="title">{value}</Text></span>{/if}{/if}
  </div>
</div>

<style>
  .fact { --corner: var(--outer-corner, var(--radius)); --side: var(--size-dial); position: relative; flex: none; width: var(--size-dial); height: var(--size-dial); background: var(--fill-quiet); color: var(--ink); text-align: start; }
  .fills { width: auto; height: 100%; }
  .inside { position: absolute; inset: var(--outer-room, var(--space-gap)); display: flex; flex-direction: column; justify-content: space-between; align-items: start; gap: var(--space-nest); pointer-events: none; }
  .what { display: flex; align-items: center; gap: var(--space-tight); max-width: 100%; min-width: 0; }
  .value { max-width: 100%; overflow-wrap: anywhere; }
  /* Only there to be measured. */
  .word { position: absolute; width: min-content; visibility: hidden; }
</style>
