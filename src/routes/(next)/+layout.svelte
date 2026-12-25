<script lang="ts">
  import Shell from '../../next/Shell.svelte';
  let { data, children } = $props();
</script>

<svelte:head><title>Coast</title></svelte:head>
<Shell {data}>{@render children()}</Shell>
