<script module lang="ts">
  import { ferry, saltglass } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { base: { won: true }, more: [{ title: 'What stands round it', all: { light: { won: true }, medals: { many: 5 } } }] };
</script>
<script lang="ts">
  import { Card, Prize } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Prize {...options}><Card name={ferry.name} art={ferry.tall} onclick={() => {}} /></Prize>
