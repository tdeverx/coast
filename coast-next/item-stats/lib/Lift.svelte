<!-- How far something is up, from 0 to 1, on the kit's spring. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { useGlide } from './glide.svelte';
  let { up, children }: { up: boolean; children: Snippet<[number]> } = $props();
  const far = useGlide(() => [up ? 1 : 0]);
</script>

{@render children(far.now[0]!)}
