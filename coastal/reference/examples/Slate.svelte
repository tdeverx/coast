<script module lang="ts">
  import { ferry, saltglass, sun } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { base: { who: { name: 'Ada Finch', art: ferry.tall }, line: '7 movies', art: saltglass.wide } };
</script>
<script lang="ts">
  import { Card, Slate } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Slate who={{ name: 'Ada Finch' }} art={saltglass.wide} {...options} onclick={() => {}}>{#each [ferry, saltglass, sun] as one (one.name)}<Card name={one.name} art={one.tall} onclick={() => {}} />{/each}</Slate>
