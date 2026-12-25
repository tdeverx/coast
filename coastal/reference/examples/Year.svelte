<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { months: true }, range: { on: [0, 349, 1] } };
</script>
<script lang="ts">
  import { Widget, Year } from '../../charts';
  import { year } from '../made-up-days';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

<Widget live name="A year" says="612h" note="this year" to={349} at={options.on} onat={(at) => change('on', at)}><Year {...options} values={year} first={new Date(2026, 0, 1)} today={349} /></Widget>
