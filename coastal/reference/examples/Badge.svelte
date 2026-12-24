<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { count: 3 }, more: [{ title: 'count', all: { 'Two digits': { count: 12 }, 'More than 99': { count: 120 } } }] };
</script>
<script lang="ts">
  import { Badge } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Badge {...options} />
