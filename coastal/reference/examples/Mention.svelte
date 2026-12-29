<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { read: true } };
</script>
<script lang="ts">
  import { Mention } from '../../index';
  import { june } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Mention {...options} it={{ name: june.name, art: june.face, someone: true, open: () => {} }} />
