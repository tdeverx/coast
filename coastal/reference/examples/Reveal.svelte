<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { done: 12 }, range: { done: [0, 28, 1], on: [0, 27, 1] } };
</script>
<script lang="ts">
  import { Reveal, Widget } from '../../charts';
  import { kestrel } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

<Widget live name="Kestrel Station" says={`${options.done} of 28`} note="of Kestrel Station" to={27} at={options.on} onat={(at) => change('on', at)}><Reveal {...options} groups={[8, 10, 10]} art={kestrel.wide} /></Widget>
