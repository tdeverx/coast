<!-- The cover slot. Posters, sleeves, portraits and stills are cut to the same area,
     so none of them looks more important than another. -->
<script lang="ts">
  import type { Cover } from '../model';
  let { cover, stand = false }: { cover: Cover; stand?: boolean } = $props();
</script>
<span class="cover" data-shape={cover.shape} class:stand>
  {#if cover.pieces}<span class="pieces">{#each cover.pieces.slice(0, 4) as src}<img {src} alt="" draggable="false" />{/each}</span>{:else}<img src={cover.src} alt="" draggable="false" />{/if}
</span>
<style>
  .cover { position: relative; display: block; flex: none; width: calc(var(--edge) * var(--w)); height: calc(var(--edge) * var(--h)); border-radius: var(--cover-radius); overflow: hidden; background: #15181f; --w: .8165; --h: 1.2247; }
  [data-shape=square] { --w: 1; --h: 1; } [data-shape=circle] { --w: 1; --h: 1; border-radius: 50%; } [data-shape=wide] { --w: 1.3333; --h: .75; }
  .cover::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 1px rgb(255 255 255 / .1), inset 0 1px 1px -.5px rgb(255 255 255 / .5); }
  .stand:not([data-shape=circle]) { border-end-start-radius: 3px; border-end-end-radius: 3px; }
  img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .pieces { display: grid; grid-template: 1fr 1fr / 1fr 1fr; width: 100%; height: 100%; } .pieces img { min-height: 0; }
</style>
