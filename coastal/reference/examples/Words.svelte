<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { words: 'You said it only lit when someone was coming home.' }, range: { size: [50, 200, 5] } };
</script>
<script lang="ts">
  import { Words } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const { words, ...rest } = $derived(options);
</script>

<Words {...rest}>{words}</Words>
