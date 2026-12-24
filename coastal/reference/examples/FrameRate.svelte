<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true };
</script>
<script lang="ts">
  import { Frame } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import FrameRate from '../../tools/FrameRate.svelte';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

{#snippet content()}<Behind />{/snippet}
<Frame {content} />
<FrameRate {...options} />
