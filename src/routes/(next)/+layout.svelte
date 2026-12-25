<script lang="ts">
  import Shell from '../../next/Shell.svelte';
  let { data, children } = $props();
</script>

<Shell {data}>{@render children()}</Shell>
