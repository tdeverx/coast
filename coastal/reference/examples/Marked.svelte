<script module lang="ts">
  import { ferry } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { mark: 'S', many: 3, art: ferry.wide } };
</script>
<script lang="ts">
  import { Card, Marked } from '../../index';
  import { saltglass } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Marked mark="S" many={3} {...options}>{#each [0, 1, 2] as i (i)}<Card name={i % 2 ? ferry.name : saltglass.name} art={i % 2 ? ferry.tall : saltglass.tall} onclick={() => {}} />{/each}</Marked>
