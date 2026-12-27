<script module lang="ts">
  import { ferry, saltglass } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { base: { who: { name: 'Ada Finch', art: ferry.tall }, line: '7 movies', art: saltglass.wide } };
</script>
<script lang="ts">
  import { Slate } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Slate who={{ name: 'Ada Finch' }} art={saltglass.wide} {...options} onclick={() => {}} />
