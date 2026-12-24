<script lang="ts">
  import { requireOverlay, type DivProps } from './state';
  let { id, children, ...rest }: DivProps = $props();
  const state = requireOverlay();
  const labelId = $derived(id ?? `${state.id}-title`);
  $effect(() => state.setLabel('title', labelId));
</script>
<h2 {...rest} id={labelId} data-lg-dialog-title>{@render children?.()}</h2>
