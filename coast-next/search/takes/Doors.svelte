<!-- Doors. The bar opens and the doors come down out of it. What you find is a door too. -->
<script lang="ts">
  import Edge from '../../../coastal/layout/Edge.svelte';
  import Plane from '../../../coastal/materials/Plane.svelte';
  import { useBar } from '../brain/bar.svelte';
  import { smallOf, wideOf } from '../brain/library';
  import Door from '../pieces/Door.svelte';
  import Page from '../pieces/Page.svelte';
  import Pill from '../pieces/Pill.svelte';
  import { useMotion } from '../pieces/motion.svelte';
  const { arrive } = useMotion();
  const bar = useBar();
  bar.walk = 'flat';
  // The keys go down through the doors and the pages of the open one, in the order you see them.
  bar.resting = () => bar.worlds().flatMap((door) => (door.id === `world-${bar.world}` ? [door, ...bar.pages(bar.world)] : [door]));
  const lit = (id: string) => bar.current?.id === id;
  const point = (id: string) => () => { const at = bar.list.findIndex((item) => item.id === id); if (at >= 0) bar.cursor = at; };
  const enter = (id: string) => () => { bar.world = id.slice(6); point(id)(); };
</script>

<Edge at="left" shade shown={bar.open} />
<Plane>
  <div class="column">
    <Pill />
    {#if bar.open}
      <div class="doors" id="bar-list" role="listbox" aria-label="Places and results" data-bar="">
        {#if bar.query.trim()}
          {#each bar.results as item, i (item.id)}
            <div class="slot" in:arrive={{ i }}>
              <Door id={item.id} name={item.name} note={item.note} icon={item.icon} art={i === bar.cursor ? wideOf(item.title) : smallOf(item.title)} open={i === bar.cursor && item.kind === 'title'} lit={i === bar.cursor} onclick={() => bar.pick(item)}>
                {#each item.kind === 'title' ? bar.actions(item.title!).slice(0, -1) : [] as action (action.id)}<Page item={action} onclick={() => bar.pick(action)} />{/each}
              </Door>
            </div>
          {:else}<Door id="none" name="Nothing called that" icon="search" onclick={() => bar.type('')} />{/each}
        {:else}
          {#each bar.worlds() as door, i (door.id)}
            {@const open = door.id === `world-${bar.world}`}
            <div class="slot" in:arrive={{ i }}>
              <Door id={door.id} name={door.name} icon={door.icon} art={open ? wideOf(door.title) : smallOf(door.title)} {open} lit={lit(door.id)} onclick={enter(door.id)}>
                {#each bar.pages(bar.world) as page (page.id)}<Page item={page} here={bar.isHere(page)} lit={lit(page.id)} onclick={() => bar.pick(page)} onpointermove={point(page.id)} />{/each}
              </Door>
            </div>
          {/each}
        {/if}
      </div>
    {/if}
  </div>
</Plane>

<style>
  .column { position: absolute; inset: 0; padding: var(--space-edge); display: grid; grid-template-rows: max-content minmax(0, 1fr); justify-items: start; gap: var(--space-nest); }
  .doors { display: flex; flex-direction: column; gap: var(--space-nest); width: min(100%, var(--size-panel)); max-height: 100%; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; border-radius: var(--radius); pointer-events: auto; }
  .slot { flex: none; }
</style>
