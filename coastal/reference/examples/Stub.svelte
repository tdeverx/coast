<script module lang="ts">
  import { saltglass } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { base: { day: 'Fri 25 Dec', line: '21:10' } };
</script>
<script lang="ts">
  import { Card, Stub } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Stub day="Fri 25 Dec" {...options}><Card name={saltglass.name} art={saltglass.tall} onclick={() => {}} /></Stub>
