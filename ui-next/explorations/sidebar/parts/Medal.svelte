<!-- The latest trophy, small. The badge itself belongs to the charts exploration. -->
<script lang="ts">
  import { tall } from '../../shared/data'; import Badge from '../../charts/kit/Badge.svelte'; import type { Shape } from '../../charts/kit/Badge.svelte';
  let { art, shape = 'round', progress = 1, size = '100%', turn = false }: { art: string; shape?: Shape; progress?: number; size?: string; turn?: boolean } = $props();
</script>
<Badge art={tall(art)} {shape} {progress} {size} {turn} />
