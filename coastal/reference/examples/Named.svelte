<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { name: 'Saltglass', line: 'Two episodes left' } };
</script>
<script lang="ts">
  import { Named } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Named name="Saltglass" {...options} />
