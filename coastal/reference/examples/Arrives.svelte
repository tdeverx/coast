<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true };
</script>
<script lang="ts">
  import { Arrives, Rows } from '../../index';
  import { notes } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

{#key JSON.stringify(options)}<Arrives {...options}><Rows label="Going on" notes={[notes.invite, notes.coming, notes.ready]} /></Arrives>{/key}
