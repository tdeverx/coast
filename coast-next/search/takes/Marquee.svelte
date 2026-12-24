<!-- Marquee. The whole screen is where you could go: big words, and the picture of the one you are on. -->
<script lang="ts">
  import Plane from '../../../coastal/materials/Plane.svelte';
  import Shade from '../../../coastal/materials/Shade.svelte';
  import { useBar, type Item } from '../brain/bar.svelte';
  import { wideOf } from '../brain/library';
  import { useMotion } from '../pieces/motion.svelte';
  const { arrive } = useMotion();
  const bar = useBar();
  bar.walk = 'cross';
  bar.resting = () => bar.worlds().map((world) => ({ ...world, run: () => { const id = world.id.slice(6); bar.go({ world: id, page: bar.pages(id)[0].name }); bar.hide(); } }));
  // Open on the word you are in.
  $effect.pre(() => { if (bar.open) bar.cursor = Math.max(0, bar.worlds().findIndex((world) => world.id === `world-${bar.at.world}`)); });
  const art = $derived(wideOf(bar.line[bar.sub]?.title ?? bar.current?.title ?? bar.here.world.art));
  const has = (item: Item, i: number) => (i === bar.cursor ? bar.line : []);
</script>

<Plane>
  <div class="stage" id="bar-list" role="listbox" aria-label="Places and results">
    {#key art}{#if art}<img src={art} alt="" transition:arrive={{ move: 'refocus' }} />{/if}{/key}
    <Shade edge="bottom" solid /><Shade edge="left" />
    <div class="words" data-bar="">
      {#each bar.list as item, i (item.id)}
        <div class="row" in:arrive={{ i }}>
          <button class="word" class:lit={i === bar.cursor} type="button" id="bar-{item.id}" role="option" aria-selected={i === bar.cursor && bar.sub < 0} onclick={() => (i === bar.cursor || matchMedia('(hover: hover)').matches ? bar.pick(item) : bar.point(i))} onpointermove={(event) => { if (event.pointerType === 'mouse') bar.point(i); }}>{item.name}</button>
          {#if has(item, i).length || (i === bar.cursor && item.note)}
            <div class="along">
              {#each has(item, i) as part, j (part.id)}
                <button class="part" class:lit={j === bar.sub || bar.isHere(part)} type="button" id="bar-{part.id}" onclick={() => bar.pick(part)} onpointermove={(event) => { if (event.pointerType === 'mouse') bar.point(i, j); }} in:arrive={{ i: j, along: 'x' }}>{part.name}</button>
              {:else}<span class="part">{item.note}</span>{/each}
            </div>
          {/if}
        </div>
      {:else}<span class="word">Nothing called that</span>{/each}
    </div>
  </div>
</Plane>

<style>
  .stage { position: absolute; inset: 0; background: var(--canvas); overflow: hidden; pointer-events: auto; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .words { position: absolute; inset: calc(var(--reach-blur) - var(--space-edge)) 0 0; display: grid; grid-template-columns: minmax(0, 1fr); align-content: safe end; gap: var(--space-gap); padding: var(--space-edge); padding-bottom: calc(var(--reach-blur) - var(--space-edge)); overflow-y: auto; scrollbar-width: none; }
  .row { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--space-edge); min-width: 0; }
  .word { min-width: 0; max-width: min(100%, max(var(--size-panel), calc(100% - 1.5 * var(--size-panel)))); padding: 0 0 var(--space-tight); border: 0; background: none; color: var(--muted); font: var(--text-hero); letter-spacing: var(--tracking-tight); text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: pointer; transition: color var(--motion); }
  .along { display: flex; flex-wrap: wrap; gap: var(--space-edge); }
  .part { padding: 0; border: 0; background: none; color: var(--muted); font: var(--text-title); letter-spacing: var(--tracking-tight); cursor: pointer; transition: color var(--motion); }
  .lit { color: var(--ink); }
</style>
