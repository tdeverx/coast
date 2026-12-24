<script lang="ts">
  import { requireOverlay, type DivProps } from './state';
  let { id, children, ...rest }: DivProps = $props();
  const state = requireOverlay();
  const labelId = $derived(id ?? `${state.id}-description`);
  $effect(() => state.setLabel('description', labelId));
</script>
<p {...rest} id={labelId} data-lg-dialog-description>{@render children?.()}</p>
