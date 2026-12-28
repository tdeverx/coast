<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = {};
</script>
<script lang="ts">
  import { Vinyl } from '../../index';
  import Plate from '../../tools/Plate.svelte';
  import { album } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let on = $state(1);
</script>

<Plate shape="square"><Vinyl {...album} {on} at={84} turns onpick={(track) => { on = track; }} {...options} /></Plate>
