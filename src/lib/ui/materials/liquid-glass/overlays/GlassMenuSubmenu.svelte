<script lang="ts">
  import OverlayRoot from './OverlayRoot.svelte';
  import type { DivProps } from './state';
  let { presentation = 'stack', onOpenChange, children, ...rest }: DivProps & {
    presentation?: 'stack' | 'side'; onOpenChange?: (open: boolean) => void;
  } = $props();
</script>
<div {...rest} data-lg-menu-submenu>
  <OverlayRoot {presentation} {onOpenChange}>
    {@render children?.()}
  </OverlayRoot>
</div>
