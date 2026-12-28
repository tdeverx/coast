<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { clear: 0.5 }, range: { clear: [0, 1, 0.05] }, more: [{ title: 'clear', all: { '0%': { clear: 0 }, '50%': { clear: 0.5 }, '100%': { clear: 1 } } }] };
</script>
<script lang="ts">
  import { Clearing, Media } from '../../index';
  import Plate from '../../tools/Plate.svelte';
  import { saltglass } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Plate><Clearing clear={options.clear as number}><Media size="fill" shape="wide" art={saltglass.wide} name="Saltglass" /></Clearing></Plate>
