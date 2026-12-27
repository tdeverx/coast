<!-- Tells when the part of a menu it stands in comes up, and when it goes, so what that part shows is only asked for then. Draws nothing. -->
<script lang="ts">
  import { onMount } from 'svelte';
  let { onopen, onclose }: { onopen: () => void; onclose?: () => void } = $props();
  onMount(() => { onopen(); return onclose; });
</script>
