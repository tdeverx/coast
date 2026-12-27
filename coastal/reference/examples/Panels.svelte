<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { whole: false } };
</script>
<script lang="ts">
  import { Panels } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let at = $state(0);
</script>

<Panels label="Night Ferry" pages={titles.slice(0, 3).map(({ tall }) => ({ art: tall, wide: 400, high: 600, panels: [[0, 0, 400, 300], [0, 300, 200, 300], [200, 300, 200, 300]] }))} bind:at whole={options.whole} />
