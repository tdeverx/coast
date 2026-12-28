<!-- Rows one after the other, for as long as someone scrolls. They only begin once this stands on the page, so nobody waits for what is far below. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import type { Known } from '../card/known.svelte';
  import Rows from '../for-you/Rows.svelte';
  import type { Fixed } from '../for-you/spread';
  import type { Visit } from '../for-you/visit.svelte';
  import Row from './Row.svelte';
  import { there, type Spec } from './sheet';
  let { visit: begin, fixed, known, onover }: { visit: () => Visit; /** What is in a row that only this page has. */ fixed?: (one: Fixed) => Spec | undefined; known: Known; /** They are through. */ onover?: () => void } = $props();
  const visit = untrack(() => begin());
  $effect(() => { if (visit.over) untrack(() => onover?.()); });
  const of = (one: Fixed) => { const spec = fixed?.(one); return spec && there(spec) ? spec : undefined; };
</script>

{#snippet first(which: Fixed)}{@const one = of(which)}{#if one}<Row {one} {known} />{/if}{/snippet}
<Rows {visit} {known} {first} has={(one) => !!of(one)} />
