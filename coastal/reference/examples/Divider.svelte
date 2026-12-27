<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: {} };
</script>
<script lang="ts">
  import { Cell, Cells, Divider } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Cells label="Example"><Cell icon="play" label="Resume" /><Divider {...options} /><Cell icon="share" label="Share" /></Cells>
