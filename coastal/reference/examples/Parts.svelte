<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, range: { on: [0, 3, 1] } };
</script>
<script lang="ts">
  import { Parts, Widget } from '../../charts';
  import { parts } from '../made-up-days';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

<Widget live name="What it was" says="Mostly watching" note="9h 30m of 16h this week" to={3} at={options.on} onat={(at) => change('on', at)}><Parts {...options} {parts} /></Widget>
