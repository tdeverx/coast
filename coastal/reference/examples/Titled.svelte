<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { title: 'Together' } };
</script>
<script lang="ts">
  import { Bars, Surface, Titled } from '../../index';
  import { shares } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Titled {...{ title: '', ...options }}><Surface material="glass" size="panel" nest><Bars lying label="Who watches" bars={shares} /></Surface></Titled>
