<script lang="ts">
  import type { DialogActionsDirection, DivProps } from './state';
  let { direction = 'horizontal', children, ...rest }: DivProps & { direction?: DialogActionsDirection } = $props();
</script>
<div {...rest} data-lg-dialog-actions data-direction={direction}>{@render children?.()}</div>
