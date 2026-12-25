<!-- Stand-in until the real one is merged. -->
<script lang="ts">
  import type { Yours } from "../yours.svelte";
  const rest: { settings?: Yours; user?: unknown; managed?: boolean; path?: string[]; disabled?: boolean; onopen?: (id: string) => void } = $props();
  void rest;
</script>
