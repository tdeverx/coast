<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true };
</script>
<script lang="ts">
  import { Frame, Stage } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import { ferry } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet stage()}<Stage art={ferry.wide} {...options} />{/snippet}
<Frame {content} {stage} />
