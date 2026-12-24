<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { edge: 'bottom' } };
</script>
<script lang="ts">
  import { Fade, Media } from '../../index';
  import Plate from '../../tools/Plate.svelte';
  import { saltglass } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Plate><Fade {...options}><Media size="fill" shape="wide" art={saltglass.wide} name="Saltglass" /></Fade></Plate>
