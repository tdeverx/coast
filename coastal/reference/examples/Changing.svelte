<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { by: 'roll', role: 'title' } };
</script>
<script lang="ts">
  import { Button, Stack, Changing } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const all = ['38 min', '37 min', '9 min', 'Watched'];
  let at = $state(0);
</script>

<Stack><Changing {...options} text={all[at]!} /><Button label="Change it" onclick={() => (at = (at + 1) % all.length)} /></Stack>
