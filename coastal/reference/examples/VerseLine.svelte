<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = {};
</script>
<script lang="ts">
  import { Verse } from '../../index';
  import Plate from '../../tools/Plate.svelte';
  import { verse } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let at = $state(84);
</script>

<Plate shape="square"><Verse label="Slow Harbour" lines={verse} {at} onseek={(to) => { at = to; }} {...options} /></Plate>
