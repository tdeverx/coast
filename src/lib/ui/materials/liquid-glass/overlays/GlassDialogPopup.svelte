<script lang="ts">
  import type { GlassDialogPopupProps } from './state';
  import GlassPanel from './GlassPanel.svelte';
  let { radius = 34, width = 300, ...props }: GlassDialogPopupProps = $props();
</script>
<GlassPanel {...props} mode="dialog" {radius} {width} />
