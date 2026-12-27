<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { value: 60 }, range: { value: [0, 100, 1] }, with: { marks: { min: 0, max: 5, value: 2 } } };
</script>
<script lang="ts">
  import { Cell, Cells, Slider } from '../../index';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

<Cells label="Example"><Cell icon="volume" label="Volume" value={String(options.value)}><Slider {...options} bind:value={() => options.value, (value) => change('value', value)} /></Cell></Cells>
