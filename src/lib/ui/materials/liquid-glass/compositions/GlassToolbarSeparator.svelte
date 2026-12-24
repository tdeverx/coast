<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements';
  let attrs: Omit<HTMLAttributes<HTMLSpanElement>, 'children'> = $props();
</script>
<span {...attrs} role="separator" data-lg-toolbar-separator></span>
