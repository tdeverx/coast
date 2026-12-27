<script module lang="ts">
  import { saltglass } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { base: { name: 'The Keeper', line: 'Ada Finch, 520 pages', art: saltglass.tall, open: true }, range: { thick: [0, 1, 0.05], high: [0.5, 1, 0.05] } };
</script>
<script lang="ts">
  import { Spine } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Spine name="The Keeper" art={saltglass.tall} {...options} />
