<!-- 2. Mosaic. A grid of small screens, each made of one theme. The one in use is the large one, and what is on it can be pressed: press the button, the bar or the knob and change what that is made of, right under it. -->
<script lang="ts">
  import { Stack, Text, type Slot } from '../../../coastal';
  import type { Themes } from '../../materials/themes.svelte';
  import Fine from '../Fine.svelte';
  import { pictureFor } from '../shared';
  import Tiny from '../Tiny.svelte';
  import Tools from '../Tools.svelte';
  let { themes }: { themes: Themes } = $props();
  let slot = $state<Slot>('secondary');
  const at = $derived(themes.all.findIndex(({ id }) => id === themes.now?.id));
</script>

<Stack>
  <div class="grid">
    <div class="tile large"><Tiny theme={themes.theme} art={pictureFor(Math.max(0, at)).wide} big picked={slot} onpick={(to) => (slot = to)} /></div>
    {#each themes.all as one, i (one.id)}
      {#if one.id !== themes.now?.id}<button type="button" class="tile" onclick={() => themes.pick(one)}><Tiny theme={one.theme} art={pictureFor(i).wide} /><Text role="small" lines={1}>{one.name}</Text></button>{/if}
    {/each}
  </div>
  <Fine {themes} part={slot} />
  <Tools {themes} />
</Stack>

<style>
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-nest); }
  .tile { display: grid; gap: var(--space-tight); padding: 0; border: 0; background: none; color: inherit; text-align: start; cursor: pointer; pointer-events: auto; min-width: 0; }
  .large { grid-column: 1 / -1; cursor: default; }
</style>
