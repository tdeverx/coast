<!-- Two piles that do not agree: whoever loved it, and whoever did not. Each is a `Quote` with the others under it. -->
<script lang="ts">
  import Quote from './Quote.svelte';
  import type { Review } from '../rows/said';
  let { all, line }: { all: Review[]; line: string } = $props();
  let at = $state(0);
  const from = (n: number) => all[(at + n) % all.length]!;
</script>
<Quote one={from(0)} behind={[from(1).art, from(2).art]} {line} onclick={() => (at += 1)} />
