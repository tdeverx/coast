<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { pulls: true } };
</script>
<script lang="ts">
  import { Sheet, Widget } from '../../charts';
  import { days, today } from '../made-up-days';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let at = $state(today);
</script>

<Widget live bare name="A page for each day"><Sheet {...options} {days} label="A page for each day" bind:at /></Widget>
