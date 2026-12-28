<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { hint: 'Answer Sol' }, more: [{ title: 'onreact', all: { 'With reactions': {}, 'Only to write': { onreact: undefined } } }] };
</script>
<script lang="ts">
  import { Write } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Write onsend={() => {}} onreact={() => {}} {...options} />
