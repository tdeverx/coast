<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { low: true } };
</script>
<script lang="ts">
  import { Words } from '../../index';
  import { Preview } from '../../studio';
  import { saltglass } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Preview art={saltglass.wide} {...options}><Words>Who lit the lamp?</Words></Preview>
