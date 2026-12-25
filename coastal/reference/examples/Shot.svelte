<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true };
</script>
<script lang="ts">
  import { Shot, Widget } from '../../charts';
  import { ferry } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let pressed = $state(false);
</script>

<Widget bare name="A picture to press" says={ferry.name} note={pressed ? 'Chosen' : 'Press it'}><Shot art={ferry.wide} label={ferry.name} {pressed} on={pressed} {...options} onclick={() => (pressed = !pressed)} /></Widget>
