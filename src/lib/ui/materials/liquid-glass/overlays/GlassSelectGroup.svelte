<script lang="ts">
  import type { DivProps } from './state';
  let { children, ...rest }: DivProps = $props();
</script>
<div {...rest} data-lg-select-group role="group">{@render children?.()}</div>
