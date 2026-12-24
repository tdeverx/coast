<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { shown: 'saltglass' } };
</script>
<script lang="ts">
  import { Pictures } from '../../index';
  import Plate from '../../tools/Plate.svelte';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const all = titles.map(({ id, wide }) => ({ id, art: wide }));
</script>

<Plate><Pictures {all} {...options} /></Plate>
