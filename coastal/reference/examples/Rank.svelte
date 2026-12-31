<script module lang="ts">
  import { saltglass } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { base: { place: 1, art: saltglass.wide }, with: { href: { label: saltglass.name } }, range: { size: [0.5, 1, 0.05] } };
</script>
<script lang="ts">
  import { Card, Rank } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Rank {...options}><Card name={saltglass.name} art={saltglass.tall} /></Rank>
