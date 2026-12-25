<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { more: [{ title: 'edge, solid', all: { bottom: { edge: 'bottom', solid: true } } }] };
</script>
<script lang="ts">
  import { Shade } from '../../index';
  import Plate from '../../tools/Plate.svelte';
  import { saltglass } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Plate art={saltglass.wide}><Shade {...options} /></Plate>
