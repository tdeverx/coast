<!-- What the bar opens to: cells of every size on one grid, ten parts wide. -->
<script lang="ts">
  import Text from '../../../coastal/elements/Text.svelte';
  import { useBar } from '../brain/bar.svelte';
  import Cell from './Cell.svelte';
  import { useArrivals } from './motion.svelte';
  const bar = useBar(), { arrive } = useArrivals();
  const line = (at: number) => bar.lines.findIndex((entry) => entry.includes(at));
  $effect(() => { const id = bar.current?.id; if (bar.open && id) document.getElementById(`bar-${id}`)?.parentElement?.scrollIntoView({ block: 'nearest' }); });
</script>

{#key bar.path.length}
  <div class="cells" id="bar-list" role="listbox" aria-label="Places, people, settings and results">
    {#each bar.list as item, i (item.id)}
      {#if item.above}<div class="above"><Text role="small" quiet>{item.above}</Text></div>{/if}
      <div class="slot" data-fit={item.fit ?? 'line'} {@attach arrive(line(i), bar.path.length ? 'x' : 'y')}>
        <Cell {item} lit={i === bar.cursor} here={bar.isHere(item) || item.id === `world-${bar.at.world}`} onpick={() => bar.pick(item)} onpoint={() => (bar.cursor = i)} />
      </div>
    {:else}<div class="above"><Text quiet>Nothing called that</Text></div>{/each}
  </div>
{/key}

<style>
  .cells { display: grid; grid-template-columns: repeat(10, minmax(0, 1fr)); align-content: start; gap: var(--space-nest); max-height: calc(100svh - 2 * var(--space-edge) - var(--size-control)); padding: 0 var(--space-nest) var(--space-nest); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; }
  .slot { grid-column: span 10; }
  [data-fit='tile'] { grid-column: span 2; }
  [data-fit='half'] { grid-column: span 5; }
  .above { grid-column: span 10; padding: var(--space-nest) var(--space-nest) 0; }
</style>
