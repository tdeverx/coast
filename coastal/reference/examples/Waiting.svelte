<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { as: 'cards', many: 1 }, range: { many: [1, 14, 1] } };
</script>
<script lang="ts">
  import { Waiting } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Waiting {...options} />
