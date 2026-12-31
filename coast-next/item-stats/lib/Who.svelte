<!-- Someone at a place, by the middle of their picture. -->
<script lang="ts">
  import { Avatar } from '../../../coastal';
  import type { Face } from './data';
  let { who, x, y, size = 44, at, n = 0, z, aside = false }: { who: Face; x: number; y: number; size?: number; at?: number; n?: number; z?: number; aside?: boolean } = $props();
</script>

<span class="who comes" class:aside data-at={at} style:left="{x - size / 2}px" style:top="{y - size / 2}px" style:width="{size}px" style:height="{size}px" style:--n={n} style:z-index={z}><Avatar name={who.name} art={who.art} size="fill" /></span>

<style>
  .who { position: absolute; display: block; }
</style>
