<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, with: { material: { material: 'fill' }, state: { message: 'That didn’t come through' } } };
</script>
<script lang="ts">
  import { Cells, Surface } from '../../index';
  import Lines from '../parts/Lines.svelte';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

{#if options.material === 'fill'}<Surface material="glass" size="panel" nest="tight"><Lines material="fill" /></Surface>{:else}<Lines {...options} />{/if}
