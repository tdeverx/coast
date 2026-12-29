<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { read: true } };
</script>
<script lang="ts">
  import { Sentence } from '../../index';
  import { told } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Sentence {...options} told={told[0]!} />
