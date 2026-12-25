<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, range: { on: [0, 4, 1] } };
</script>
<script lang="ts">
  import { Meet, Widget } from '../../charts';
  import { shares } from '../made-up-days';
  import { june, morgan } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

<Widget live name="You and June" says="82%" note="you and June" to={4} at={options.on} onat={(at) => change('on', at)}><Meet {...options} {shares} a={{ name: morgan.name, art: morgan.face }} b={{ name: june.name, art: june.face }} /></Widget>
