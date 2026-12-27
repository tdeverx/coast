<script module lang="ts">
  import { ferry, saltglass } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { base: { art: saltglass.wide, edge: '1996' } };
</script>
<script lang="ts">
  import { Card, Film } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Film art={ferry.wide} {...options}>{#snippet children(picture)}<Card name={saltglass.name} shape="wide" {picture} onclick={() => {}} />{/snippet}</Film>
