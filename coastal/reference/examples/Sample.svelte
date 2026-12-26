<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { on: true } };
</script>
<script lang="ts">
  import { Sample } from '../../index';
  import { titles } from '../made-up';
  import { themes } from '../themes';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

<Sample {...themes[1]!} art={titles[0]!.wide} {...options} onpick={() => change('on', !options.on)} />
