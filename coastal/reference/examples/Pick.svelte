<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { turns: true } };
</script>
<script lang="ts">
  import { Pick, Widget } from '../../charts';
  import { picks } from '../made-up-days';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let at = $state(0);
</script>

<Widget live over name="Pick for me" says={picks[at]!.name} note={picks[at]!.line}><Pick {...options} things={picks} label="Pick for me" bind:at /></Widget>
