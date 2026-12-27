<script module lang="ts">
  import { saltglass } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { base: { name: saltglass.name, line: 'Episode 4, 44 min', short: '4', art: saltglass.wide, open: true } };
</script>
<script lang="ts">
  import { Card, Strip } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Strip name={saltglass.name} art={saltglass.wide} {...options}>{#snippet children(picture)}<Card shape="wide" name={saltglass.name} {picture} slim={!options.open} onclick={() => {}} />{/snippet}</Strip>
