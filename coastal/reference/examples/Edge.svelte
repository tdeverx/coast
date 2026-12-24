<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { at: 'bottom', shade: true } };
</script>
<script lang="ts">
  import { Edge, Frame } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet blur()}{#key options.at}<Edge {...options} />{/key}{/snippet}
<Frame {content} {blur} />
