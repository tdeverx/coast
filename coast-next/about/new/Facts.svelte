<!-- Concept piece, not in the kit: facts as a small label with what it says under it, in columns that line up. -->
<script lang="ts">
  import { Text } from '../../../coastal';
  import type { Fact } from '../facts';
  import Values from './Values.svelte';
  let { facts, line = false }: { facts: Fact[]; line?: boolean } = $props();
</script>

<dl class:line>{#each facts as fact (fact.label)}<div><dt><Text role="small" quiet>{fact.label}</Text></dt><dd><Values {fact} />{#if fact.line}<Text role="small" quiet>{fact.line}</Text>{/if}</dd></div>{/each}</dl>

<style>
  /* No more than three beside each other, or six where there is only the one line of them. */
  dl { --most: 3; display: grid; grid-template-columns: repeat(auto-fill, minmax(max(var(--size-dial), (100% - (var(--most) - 1) * var(--space-gap)) / var(--most)), 1fr)); align-items: start; gap: var(--space-edge) var(--space-gap); margin: 0; }
  .line { --most: 6; }
  div { display: grid; gap: var(--space-tight); }
  dd { display: grid; margin: 0; }
</style>
