<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { turns: true } };
</script>
<script lang="ts">
  import { Coin, Widget } from '../../charts';
  import back from '../art/coin-back.webp';
  import front from '../art/coin-front.webp';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Widget live bare name="An award"><Coin {...options} {front} {back} name="Opening Night" /></Widget>
