<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true };
</script>
<script lang="ts">
  import { Days } from '../../charts';
  import { days, today } from '../made-up-days';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let at = $state(today);
</script>

<Days {...options} {days} label="Days" bind:at />
