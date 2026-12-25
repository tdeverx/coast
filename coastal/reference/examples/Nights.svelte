<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, range: { on: [15, 21, 1], over: [15, 21, 1] } };
</script>
<script lang="ts">
  import { Nights, Widget } from '../../charts';
  import { days, today } from '../made-up-days';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

<Widget live name="Plan the week" says="This week" note="what is planned" from={today} to={today + 6} at={options.on} onat={(at) => change('on', at)}><Nights {...options} days={days.slice(today, today + 7)} /></Widget>
