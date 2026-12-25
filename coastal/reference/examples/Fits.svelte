<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true };
</script>
<script lang="ts">
  import { Fits, Widget } from '../../charts';
  import { fits, spans } from '../made-up-days';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let value = $state('30');
  const fitting = $derived(fits.filter(({ minutes }) => minutes <= +value));
</script>

<Widget bare name="Time for" says={spans.find((span) => span.value === value)!.label} note={`${fitting.length} of ${fits.length} fit`}><Fits {...options} things={fits} {spans} bind:value says={(minutes) => `${minutes}m`} label="How long you have" /></Widget>
