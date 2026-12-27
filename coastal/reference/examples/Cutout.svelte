<script module lang="ts">
  import { saltglass } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { base: { text: 'Pink skies', art: saltglass.wide } };
</script>
<script lang="ts">
  import { Cutout } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Cutout text="Pink skies" {...options} />
