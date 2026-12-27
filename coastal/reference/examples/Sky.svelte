<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { weather: 'clear' } };
</script>
<script lang="ts">
  import { Sky } from '../../index';
  import Plate from '../../tools/Plate.svelte';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Plate><Sky {...options} /></Plate>
