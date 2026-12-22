<script lang="ts">
  import type { GlassMenuPopupProps } from './state';
  import GlassPanel from './GlassPanel.svelte';
  let props: GlassMenuPopupProps = $props();
</script>
<GlassPanel {...props} mode="menu"  />
