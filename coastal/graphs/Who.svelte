<!-- Someone at a place, by the middle of their picture. -->
<script lang="ts">
  import { useAside } from './aside.svelte';
  import Avatar from '../elements/Avatar.svelte';
  import type { Face } from '../elements/note';
  const back = useAside();
  let { who, x, y, size, at, n = 0, aside = false }: { who: Face; x: number; y: number; size: number; at?: number; n?: number; aside?: boolean } = $props();
</script>

<span class="who comes" {@attach back(() => aside)} data-at={at} style:left="{x - size / 2}px" style:top="{y - size / 2}px" style:width="{size}px" style:height="{size}px" style:--n={n}><Avatar name={who.name} art={who.art} size="fill" /></span>

<style>
  .who { position: absolute; display: block; }
</style>
