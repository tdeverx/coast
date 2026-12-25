<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true };
</script>
<script lang="ts">
  import { Coming, Widget } from '../../charts';
  import { asked } from '../made-up-days';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let on = $state(0);
</script>

<Widget bare name="On its way" says={asked[on]!.name} note={asked[on]!.here >= 1 ? 'It is here' : asked[on]!.here ? 'On its way' : 'Asked for'}><Coming {...options} things={asked} {on} onpress={(at) => (on = at)} /></Widget>
