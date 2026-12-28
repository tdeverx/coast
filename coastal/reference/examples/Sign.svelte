<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { value: 0.62, size: 'large' }, with: { of: { as: 'parts', value: 4 }, icon: { as: 'fill' } }, range: { value: [0, 1, 0.01], of: [1, 12, 1] } };
</script>
<script lang="ts">
  import { Sign } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Sign value={0.62} {...options} />
