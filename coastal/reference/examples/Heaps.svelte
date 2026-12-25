<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, range: { on: [0, 4, 1] } };
</script>
<script lang="ts">
  import { Heaps, Widget } from '../../charts';
  import { heaped } from '../made-up-days';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

<Widget live name="How you rate" says="3.7 stars" note="on average" to={4} at={options.on} onat={(at) => change('on', at)}><Heaps names={['1', '2', '3', '4', '5']} {...options} things={heaped} piles={5} /></Widget>
