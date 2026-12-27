<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = {};
</script>
<script lang="ts">
  import { Soft } from '../../index';
  import Plate from '../../tools/Plate.svelte';
  import { saltglass } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Plate art={saltglass.wide}><Soft edge="bottom" {...options} /></Plate>
