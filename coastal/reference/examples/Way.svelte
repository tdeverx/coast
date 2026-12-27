<script module lang="ts">
  import { saltglass } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { base: { on: 'next' }, range: { by: [0, 3, 1] } };
</script>
<script lang="ts">
  import { Card, Way } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Way {...options}><Card name={saltglass.name} art={saltglass.tall} /></Way>
