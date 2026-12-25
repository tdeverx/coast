<!--
  What fits in the time someone has. Clear glass slides over how long that is, and everything short enough is whole.
  The rest goes under the shade.
-->
<script lang="ts">
  import Segmented from '../elements/Segmented.svelte';
  import Text from '../elements/Text.svelte';
  import Shade from '../materials/Shade.svelte';
  import type { Fit } from './data';
  import Shot from './Shot.svelte';
  let { things, spans, value = $bindable(), says, label, onpress }: {
    /** The shortest first. Four fill it. */
    things: Fit[];
    /** How long someone can have, the shortest first: a word for each and its minutes. */
    spans: { value: string; label: string; minutes: number }[];
    /** Which of those is chosen. */
    value: string;
    /** How long something takes, in words, from its minutes. */
    says: (minutes: number) => string;
    /** For a screen reader. */
    label: string;
    /** One that fits was pressed. */
    onpress?: (thing: Fit) => void;
  } = $props();
  const most = $derived(spans.find((span) => span.value === value)?.minutes ?? 0);
</script>

<span class="fits">
  <span class="all">{#each things as thing (thing.id)}{@const fits = thing.minutes <= most}
    <Shot art={thing.art} back={!fits} disabled={!fits} label={`${thing.name}, ${says(thing.minutes)}${fits ? '' : ', too long'}`} onclick={() => onpress?.(thing)}><Shade edge="bottom" /><span class="long"><Text role="small">{says(thing.minutes)}</Text></span></Shot>
  {/each}</span>
  <Segmented {label} options={spans} bind:value />
</span>

<style>
  .fits { position: absolute; inset: 0; display: grid; grid-template-rows: minmax(0, 1fr) auto; gap: var(--space-nest); justify-items: start; }
  .all { display: grid; grid-template: repeat(2, minmax(0, 1fr)) / repeat(2, minmax(0, 1fr)); gap: var(--space-nest); width: 100%; min-height: 0; }
  .long { position: absolute; inset: auto var(--space-nest) var(--space-nest); display: block; }
</style>
