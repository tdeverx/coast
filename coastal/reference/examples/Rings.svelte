<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, range: { on: [0, 39, 1] } };
</script>
<script lang="ts">
  import { Rings, Widget } from '../../charts';
  import { rings } from '../made-up-days';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

<Widget live round bare name="A ring for each week" says="40 rings" note="one a week" to={39} at={options.on} onat={(at) => change('on', at)}><Rings {...options} values={rings} /></Widget>
