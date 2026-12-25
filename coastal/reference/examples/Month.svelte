<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, range: { on: [0, 30, 1], over: [15, 30, 1] } };
</script>
<script lang="ts">
  import { Month, Widget } from '../../charts';
  import { days } from '../made-up-days';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

<Widget live name="December" says="December" note="22 days with something on" to={30} at={options.on} onat={(at) => change('on', at)}><Month {...options} {days} /></Widget>
