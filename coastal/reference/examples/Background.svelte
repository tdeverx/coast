<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true };
</script>
<script lang="ts">
  import { Cells } from '../../index';
  import { Background, startGround } from '../../studio';
  let ground = $state.raw(startGround);
</script>

<Cells label="Background"><Background bind:ground /></Cells>
