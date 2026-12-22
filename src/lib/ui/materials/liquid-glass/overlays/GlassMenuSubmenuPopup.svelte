<script lang="ts">
  import type { GlassMenuPopupProps } from './state';
  import GlassPanel from './GlassPanel.svelte';
  let { side = 'right', offset = -8, ...props }: GlassMenuPopupProps = $props();
</script>
<GlassPanel {...props} mode="menu" {side} {offset} />
