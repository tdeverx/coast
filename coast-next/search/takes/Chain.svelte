<!-- Chain. Pick a thing, then what to do with it, then with whom. Going somewhere is the same move. -->
<script lang="ts">
  import Edge from '../../../coastal/layout/Edge.svelte';
  import { useBar } from '../brain/bar.svelte';
  import { last } from '../brain/library';
  import Pill from '../pieces/Pill.svelte';
  import Row from '../pieces/Row.svelte';
  import { useMotion } from '../pieces/motion.svelte';
  const { arrive } = useMotion();
  const bar = useBar();
  bar.walk = 'deep';
  bar.resting = () => [{ ...bar.asItem(last), note: 'Carry on' }, ...bar.worlds(), ...bar.commands().slice(0, 3)];
  $effect(() => { const id = bar.current?.id; if (bar.open && id) document.getElementById(`bar-${id}`)?.scrollIntoView({ block: 'nearest' }); });
</script>

<Edge at="left" shade shown={bar.open} />
<div class="at">
  <Pill>
    {#key bar.path.length}
      <div class="rows" id="bar-list" role="listbox" aria-label="Results">
        {#each bar.list as item, i (item.id)}<div class="slot" in:arrive={{ i, along: bar.path.length ? 'x' : 'y' }}><Row {item} lit={i === bar.cursor} onclick={() => bar.pick(item)} onpointermove={() => (bar.cursor = i)} /></div>{:else}<div class="none">Nothing called that</div>{/each}
      </div>
    {/key}
  </Pill>
</div>

<style>
  .at { position: absolute; inset: 0; padding: var(--space-edge); }
  .rows { display: flex; flex-direction: column; gap: var(--space-nest); max-height: calc(100svh - calc(var(--reach-blur) - var(--space-edge)) - var(--space-edge)); padding: 0 var(--space-nest) var(--space-nest); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; }
  .slot { display: grid; grid-template-columns: minmax(0, 1fr); flex: none; }
  .none { padding: var(--space-nest); color: var(--muted); }
</style>
