<!-- The slider between the two of you. -->
<script lang="ts">
  import { Avatar, Slider, Surface } from '../../coastal';
  import type { Evening } from './evening.svelte';
  import type { Pair } from './taste.svelte';
  let { evening, pair }: { evening: Evening; pair: Pair } = $props();
</script>

<div class="whose"><Surface material="glass" shape="round"><span class="between"><Avatar name="You" art={pair.you.art} label="All you" onclick={() => { evening.lean = 0; }} /><Slider label="Whose evening it is" says={() => evening.says} bind:value={evening.lean} /><Avatar name={pair.who} art={pair.face.art} label={`All ${pair.who}`} onclick={() => { evening.lean = 100; }} /></span></Surface></div>

<style>
  .whose { width: max-content; max-width: 100%; }
  .between { display: flex; align-items: center; gap: var(--space-gap); width: min(var(--size-panel), var(--width-page)); }
</style>
