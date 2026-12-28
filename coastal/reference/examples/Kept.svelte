<script module lang="ts">
  import { saltglass } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { base: { many: 12, name: 'Nights in a row', line: 'In November', art: saltglass.wide }, range: { many: [1, 80, 1] } };
</script>
<script lang="ts">
  import { Kept } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Kept many={12} name="Nights in a row" art={saltglass.wide} {...options} />
