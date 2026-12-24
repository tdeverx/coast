<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import OverlayTrigger from './OverlayTrigger.svelte';
  let props: Omit<ComponentProps<typeof OverlayTrigger>, 'kind'> = $props();
</script>
<OverlayTrigger {...props} kind="dialog" />
