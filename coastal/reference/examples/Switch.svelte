<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { label: 'Rain', on: false } };
</script>
<script lang="ts">
  import { Switch } from '../../index';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

<Switch {...options} bind:on={() => options.on, (on) => change('on', on)} />
