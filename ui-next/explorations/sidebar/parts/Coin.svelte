<!-- The charts exploration's badge, with a way to spin it on cue. -->
<script lang="ts">
  import type { Snippet } from 'svelte'; import Badge, { type Shape } from '../../charts/kit/Badge.svelte';
  let { src, size = 72, shape = 'round', progress = 1, back, hold = false, label }: { src: string; size?: number; shape?: Shape; progress?: number; back?: Snippet; hold?: boolean; label?: string } = $props();
  let turns = $state(0); export function spin() { turns++; }
</script>
{#key turns}<Badge art={src} {shape} {progress} size={`${size}px`} held={hold} turn={turns > 0} {label} {back} />{/key}
