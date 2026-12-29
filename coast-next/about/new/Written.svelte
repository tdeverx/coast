<!-- Concept piece, not in the kit: 4. No labels at all: what is known is one written sentence beside the story, and the words that matter in it are bright. -->
<script lang="ts">
  import { Text } from '../../../coastal';
  import type { About } from '../facts';
  let { about }: { about: About } = $props();
  const of = (label: string) => about.facts.find((one) => one.label === label);
  const genre = $derived(of('Genre')), studio = $derived(of('Studio')), copy = $derived(of('Your copy')), match = $derived(of('Match')), language = $derived(of('Language')), out = $derived(of('Released'));
</script>

{#snippet all(values: string[])}{#each values as value, i (value)}{#if i}{i === values.length - 1 ? ' and ' : ', '}{/if}<a href="#go" onclick={(event) => event.preventDefault()}>{value}</a>{/each}{/snippet}

<div class="written">
  <Text as="p" role="title">{about.story}</Text>
  <div class="known"><Text as="p" role="title">{#if genre}{@render all(genre.values)}, in{:else}In{/if}{' '}<b>{language?.values[0]}</b>, out since <b>{out?.values[0]}</b>.{#if studio}{' '}Made by {@render all(studio.values)}.{/if}{#if copy}{' '}Your copy is <b>{copy.values[0]}</b>.{/if}{#if match}{' '}A <b>{match.values[0]} match</b>, because you love witches and magic.{/if}</Text></div>
</div>

<style>
  .written { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, var(--size-panel)), 1fr)); align-items: start; gap: var(--space-edge) var(--space-section); }
  .known { color: color-mix(in srgb, var(--ink) var(--opacity-shade), transparent); }
  b, a { color: var(--ink); font: inherit; text-decoration: none; }
  a:is(:hover, :focus-visible) { text-decoration: underline; text-decoration-thickness: var(--size-line); text-underline-offset: var(--space-tight); }
</style>
