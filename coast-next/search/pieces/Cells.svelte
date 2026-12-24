<!-- What the bar opens to: cells of every size on one grid, four parts wide. They stand as close to the glass as to each other, so what is in them lines up with the field. -->
<script lang="ts">
  import Text from '../../../coastal/elements/Text.svelte';
  import { useMotion } from '../../../coastal/materials/linked.svelte';
  import { useBar, type Item } from '../brain/bar.svelte';
  import Cell from './Cell.svelte';
  let { list, now }: {
    list: Item[];
    /** Whether these are the ones that count, and not the ones that are leaving. */
    now: boolean;
  } = $props();
  const bar = useBar(), { arrive } = useMotion();
  // The first ones come with the list itself. After that, each new one comes into focus by itself.
  let there = false;
  $effect(() => { there = true; });
  $effect(() => { if (!now) return; const id = bar.current?.id; if (bar.open && id) document.getElementById(`bar-${id}`)?.parentElement?.scrollIntoView({ block: 'nearest' }); });
</script>

<div class="cells" id={now ? 'bar-list' : undefined} role="listbox" aria-label="Places, people, settings and results">
  {#each list as item, i (item.id)}
    {#if item.above}<div class="above" {@attach arrive(() => there)}><Text role="small" quiet>{item.above}</Text></div>{/if}
    <div class="slot" data-fit={item.fit ?? 'line'} {@attach arrive(() => there)}>
      <Cell {item} {now} lit={now && i === bar.cursor} here={bar.isHere(item) || item.id === `world-${bar.at.world}`} onpick={() => bar.pick(item)} onpoint={() => (bar.cursor = i)} />
    </div>
  {:else}<div class="above" {@attach arrive(() => there)}><Text quiet>Nothing called that</Text></div>{/each}
</div>

<style>
  .cells { display: grid; width: var(--open); grid-template-columns: repeat(4, minmax(0, 1fr)); align-content: start; gap: var(--space-tight); max-height: calc(100svh - 2 * var(--space-edge) - var(--size-control)); padding: 0 var(--space-tight) var(--space-tight); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; }
  .slot { grid-column: span 4; }
  [data-fit='tile'] { grid-column: span 1; }
  [data-fit='half'] { grid-column: span 2; }
  .above { grid-column: span 4; padding: var(--space-nest) calc(var(--space-gap) - var(--space-tight)) 0; }
</style>
