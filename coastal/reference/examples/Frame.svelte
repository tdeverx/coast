<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: {}, more: [] };
</script>
<script lang="ts">
  import { Dock, Frame, Surface, Text } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet player()}<Dock at="bottom" wide><Surface material="glass" size="row"><Text>player</Text></Surface></Dock>{/snippet}
{#snippet bar()}<Dock at="top"><Surface material="glass"><Text>bar</Text></Surface></Dock>{/snippet}
<Frame {...options} {content} {bar} {player} />
