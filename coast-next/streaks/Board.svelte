<!-- The dashboard: square cells that fill the width, as many as there is room for. Every widget is one, two or four of them. -->
<script lang="ts" generics="T">
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { resized } from '../../coastal/materials/resized';
  import type { Size } from './streak';
  let { items, key, size, item }: { items: T[]; key: (item: T) => string; size: (item: T) => Size; item: Snippet<[item: T]> } = $props();
  /** The least a cell may be is `--width-cell`. They grow to fill the line, and stay square. */
  const fills: Attachment<HTMLElement> = (node) => resized(() => {
    const css = getComputedStyle(node), gap = parseFloat(css.columnGap), least = parseFloat(css.gridAutoColumns), wide = node.clientWidth, many = Math.max(2, Math.floor((wide + gap) / (least + gap)));
    node.style.setProperty('--many', String(many));
    node.style.setProperty('--cell', `${(wide - (many - 1) * gap) / many}px`);
  }, node);
</script>

<div class="board" {@attach fills}>{#each items as one (key(one))}<div class="cell" data-fit={size(one)}>{@render item(one)}</div>{/each}</div>

<style>
  /* by hand: a small widget is as large as a large face and an edge */
  .board { --many: 2; --cell: 0px; display: grid; gap: var(--space-gap); grid-template-columns: repeat(var(--many), var(--cell)); grid-auto-rows: var(--cell); grid-auto-columns: calc(var(--size-dial) + var(--space-edge)); grid-auto-flow: dense; }
  .cell { position: relative; min-width: 0; }
  [data-fit='wide'], [data-fit='big'] { grid-column: span 2; }
  [data-fit='tall'], [data-fit='big'] { grid-row: span 2; }
</style>
