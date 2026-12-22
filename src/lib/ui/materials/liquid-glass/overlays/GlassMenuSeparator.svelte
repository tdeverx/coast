<script lang="ts">
  import type { DivProps } from './state';
  let { children, ...rest }: DivProps = $props();
</script>
<div {...rest} data-lg-menu-separator role="separator">{@render children?.()}</div>
