<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { more: [] };
</script>
<script lang="ts">
  import { Blurred } from '../../index';
  import Plate from '../../tools/Plate.svelte';
  import { saltglass } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Plate><Blurred art={saltglass.wide} {...options} /></Plate>
