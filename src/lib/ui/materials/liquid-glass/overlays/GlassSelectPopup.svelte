<script lang="ts">
  import type { GlassMenuPopupProps } from './state';
  import GlassPanel from './GlassPanel.svelte';
  let { alignItemWithTrigger = true, radius = 28, offset = alignItemWithTrigger ? 0 : 6, ...props }: GlassMenuPopupProps & { alignItemWithTrigger?: boolean } = $props();
</script>
<GlassPanel {...props} mode="listbox" {radius} {offset} alignItem={alignItemWithTrigger} />
