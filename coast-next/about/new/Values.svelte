<!-- Concept piece, not in the kit: what a fact says. Each one that has a page of its own leads there, and they go on to the next line instead of ending in dots. -->
<script lang="ts">
  import { Text } from '../../../coastal';
  import type { Fact } from '../facts';
  let { fact, role = 'body' }: { fact: Fact; role?: 'body' | 'title' } = $props();
</script>

<span>{#each fact.values as value (value)}{#if fact.goes}<a href="#go" onclick={(event) => event.preventDefault()}><Text {role}>{value}</Text></a>{:else}<Text {role}>{value}</Text>{/if}{/each}</span>

<style>
  span { display: grid; justify-items: start; }
  a { color: inherit; text-decoration: none; }
  a:is(:hover, :focus-visible) { text-decoration: underline; text-decoration-thickness: var(--size-line); text-underline-offset: var(--space-tight); }
</style>
