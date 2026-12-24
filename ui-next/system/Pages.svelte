<!-- NEW. Shows the open page of a Trail and plays the change between two of them. -->
<script lang="ts" generics="P">
  import type { Snippet } from 'svelte';
  import { makeAll, setTrail, type Trail } from './trail.svelte';
  import Leaf from './Leaf.svelte';
  let { trail, children, onscroll, solid = false }: { trail: Trail<P>; children: Snippet<[P, boolean]>; onscroll?: (top: number, page: HTMLElement) => void; solid?: boolean } = $props();
  const moves = makeAll(); setTrail(trail);
</script>
<div class="pages">{#key trail.now.n}<Leaf step={trail.now} deep={trail.deep} {trail} {moves} {onscroll} {solid} {children} />{/key}</div>
<style>.pages { position: relative; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); height: 100%; min-height: 0; overflow: clip; }</style>
