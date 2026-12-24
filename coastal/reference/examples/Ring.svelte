<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { done: 0.6 }, range: { done: [0, 1, 0.05] }, more: [{ title: 'done', all: { '0%': { done: 0 }, '25%': { done: 0.25 }, '50%': { done: 0.5 }, '100%': { done: 1 } } }] };
</script>
<script lang="ts">
  import { Ring, Surface, Icon } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Surface shape="circle" label="Example"><Icon name="download" /><Ring {...options} /></Surface>
