<script module lang="ts">
  import { saltglass } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { base: { name: saltglass.name, art: saltglass.wide, open: true }, range: { part: [0, 1, 0.05] } };
</script>
<script lang="ts">
  import { Strip } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Strip name={saltglass.name} art={saltglass.wide} {...options} />
