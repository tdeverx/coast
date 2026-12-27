<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { label: 'PIN' }, with: { sent: { many: 6, size: 'control' } } };
</script>
<script lang="ts">
  import { Pin } from '../../index';
  import { unlock } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Pin {...options} onfull={(digits) => unlock('', digits)} />
