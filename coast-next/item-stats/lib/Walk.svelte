<!-- A number that walks to where it should be, on the kit's spring. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useGlide } from './glide.svelte';
  let { to, children }: { to: number; children: Snippet<[number]> } = $props();
  const now = useGlide(() => [to]);
</script>

{@render children(now.now[0]!)}
