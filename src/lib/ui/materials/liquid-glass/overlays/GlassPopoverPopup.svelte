<script lang="ts">
  import type { GlassPopoverPopupProps } from './state';
  import GlassPanel from './GlassPanel.svelte';
  let { radius = 24, width = 300, side = 'auto', align = 'center', offset, arrow = true, replaceTrigger = false, maxHeight = Infinity, ...props }: GlassPopoverPopupProps = $props();
</script>
<GlassPanel {...props} mode="popover" {radius} {width} {side} {align} offset={offset ?? (replaceTrigger ? 0 : arrow ? 12 : 6)} {arrow} {replaceTrigger} {maxHeight} />
