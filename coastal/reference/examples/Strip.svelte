<script module lang="ts">
  import { saltglass } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { base: { name: saltglass.name, line: '1 hr 54 min', art: saltglass.wide, open: true }, range: { part: [0, 1, 0.05], done: [0, 1, 0.05] } };
</script>
<script lang="ts">
  import { Card, Strip } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Strip name={saltglass.name} art={saltglass.wide} {...options}>{#snippet children(picture)}<Card shape={options.as === 'bar' ? 'poster' : 'wide'} name={saltglass.name} {picture} onclick={() => {}} />{/snippet}</Strip>
