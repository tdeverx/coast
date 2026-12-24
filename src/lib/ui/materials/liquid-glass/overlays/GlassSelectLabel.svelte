<script lang="ts">
  import type { DivProps } from './state';
  let { children, ...rest }: DivProps = $props();
</script>
<div {...rest} data-lg-select-label>{@render children?.()}</div>
