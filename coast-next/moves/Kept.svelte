<!-- A page that may be on its way out, or waiting to be come back to: it goes on saying what it said. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { holdCore, useCore } from '../core/core.svelte';
  let { here, children }: { here: () => boolean; children: Snippet } = $props();
  holdCore(useCore(), () => here());
</script>

{@render children()}
