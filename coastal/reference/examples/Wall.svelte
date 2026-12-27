<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { label: 'All of them' } };
</script>
<script lang="ts">
  import { Card, Wall } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Wall {...options} items={titles} key={({ id }) => id}>{#snippet children(title: (typeof titles)[number])}<Card name={title.name} art={title.tall} />{/snippet}</Wall>
