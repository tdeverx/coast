<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { done: 0.62, size: 'large' }, range: { done: [0, 1, 0.01] } };
</script>
<script lang="ts">
  import { Pie } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Pie done={0.62} {...options} />
