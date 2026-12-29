<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { way: 'on', label: 'Next' } };
</script>
<script lang="ts">
  import { Arrow } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Arrow {...options as { way: 'on'; label: string }} onclick={() => {}} />
