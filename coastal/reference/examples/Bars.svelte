<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { label: 'Your week' }, more: [{ title: 'lying', all: { Lying: { lying: true } } }] };
</script>
<script lang="ts">
  import { Bars, Surface } from '../../index';
  import { days, shares } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Surface material="glass" size="panel" nest><Bars {...{ label: '', ...options }} bars={options.lying ? shares : days} /></Surface>
