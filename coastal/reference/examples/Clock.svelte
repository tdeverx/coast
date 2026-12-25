<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, range: { on: [0, 23, 1] } };
</script>
<script lang="ts">
  import { Clock, Widget } from '../../charts';
  import { hours } from '../made-up-days';
  import { saltglass } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

<Widget live round name="When you watch" says={`${options.on ?? 21}:00`} note="busiest hour" to={23} at={options.on} onat={(at) => change('on', at)}><Clock {...options} {hours} art={saltglass.tall} /></Widget>
