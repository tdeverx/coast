<script lang="ts">
  import type { GlassDialogPopupProps } from './state';
  import GlassPanel from './GlassPanel.svelte';
  let { radius = 30, width = 380, ...props }: Omit<GlassDialogPopupProps, 'placement'> = $props();
</script>
<GlassPanel {...props} mode="dialog" {radius} {width} placement="bottom" sheet />
