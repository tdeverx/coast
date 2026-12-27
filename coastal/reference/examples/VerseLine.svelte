<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { away: 0, size: 'long' } };
</script>
<script lang="ts">
  import { VerseLine } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<VerseLine text="Morning on the slow harbour" away={options.away} size={options.size} onclick={() => {}} />
