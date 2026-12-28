<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { on: true }, more: [] };
</script>
<script lang="ts">
  import { greyed, Greys, Media } from '../../index';
  import { saltglass } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Greys on={options.on}><Media art={greyed(saltglass.tall)} name="Saltglass" /></Greys>
