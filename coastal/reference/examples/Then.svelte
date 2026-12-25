<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true };
</script>
<script lang="ts">
  import { Then, Widget } from '../../charts';
  import { back } from '../made-up-days';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let at = $state(0);
</script>

<Widget bare name="Looking back" says={back[at]!.when} note={back[at]!.name}><Then {...options} things={back} bind:at /></Widget>
