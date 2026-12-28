<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { shown: true } };
</script>
<script lang="ts">
  import { Button, Jump } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Jump {...options}><Button bare material="none" icon="rewind" label="Back 10 seconds" /></Jump>
