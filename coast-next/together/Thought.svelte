<!--
  What someone thinks of all of something, as a card: its picture with their face and their stars in its corners, and their words under it. On that thing's own page it is their face instead. A press opens it in the sidebar, with what was said to it.
  The stars always show. The words wait until you have finished it.
-->
<script lang="ts">
  import { Card } from '../../coastal';
  import { faceOf, type Review } from './data';
  import One from './One.svelte';
  import { useCompany } from './state.svelte';
  let { one, on }: { one: Review; /** The page it stands on is about this already. */ on?: 'person' | 'thing' } = $props();
  const company = useCompany(), who = $derived(one.who[0]!);
  const words = $derived(one.sealed ? 'The words wait until you finish it' : one.says ? `“${one.says}”` : `${one.stars} stars, no words`);
  /** Who it is from, where the page doesn't say. */
  const told = $derived(!!one.says && !one.sealed), line = $derived(told ? (on ? `${one.stars} stars` : `${who}, ${one.stars} stars`) : on ? words : `${who}, ${words[0]!.toLowerCase()}${words.slice(1)}`);
</script>

{#if on === 'thing'}<Card shape="circle" caption name={who} line={`${one.stars} stars`} art={faceOf(who).art} onclick={() => company.answerTo(one)} />
{:else}<One one={one.sealed ? { ...one, says: undefined } : one} spoken {line} who={on ? [] : one.who} stars={one.stars} />{/if}
