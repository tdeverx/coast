<script lang="ts">
  import Material from './Material.svelte';
  import GlassGroup from './GlassGroup.svelte';
  import GlassMorph from './GlassMorph.svelte';
  import GlassHighlight from './GlassHighlight.svelte';

  let expanded = $state(false);
  let target = $state<HTMLElement | null>(null);
</script>

<div class="foundations">
  <div>
    <h3>group</h3>
    <GlassGroup style="display:flex;gap:5px;justify-content:center">
      <Material options={{ radius: 'capsule' }} class="swatch">a</Material>
      <Material options={{ radius: 'capsule' }} class="swatch">b</Material>
      <Material options={{ radius: 'capsule' }} class="swatch">c</Material>
    </GlassGroup>
  </div>

  <div>
    <h3>morph</h3>
    {#snippet center()}
      <Material options={{ radius: 'capsule' }} class="swatch">
        <button type="button" aria-expanded={expanded} onclick={() => expanded = !expanded}>{expanded ? 'fold' : 'open'}</button>
      </Material>
    {/snippet}
    {#snippet left()}<Material options={{ radius: 'capsule' }} class="swatch">a</Material>{/snippet}
    {#snippet right()}<Material options={{ radius: 'capsule' }} class="swatch">b</Material>{/snippet}
    <GlassMorph {expanded} pieces={[center, left, right]} />
  </div>

  <div>
    <h3>highlight</h3>
    <Material options={{ radius: 18 }} class="highlight">
      {#each ['one', 'two', 'three'] as name (name)}
        <button
          type="button"
          onpointerenter={(e) => target = e.currentTarget}
          onpointerleave={() => target = null}
          onfocus={(e) => target = e.currentTarget}
          onblur={() => target = null}
        >{name}</button>
      {/each}
      <GlassHighlight {target} />
    </Material>
  </div>
</div>

<style>
  .foundations { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr)); gap: 24px; }
  h3 { font: inherit; color: #dbe4ef; margin: 0 0 10px; }
  .foundations > div { background: #202b3e; border-radius: 18px; padding: 18px; }
  .foundations :global(.swatch) { display: grid; place-items: center; min-width: 42px; min-height: 42px; border-radius: 999px; }
  .foundations :global(.highlight) { display: flex; justify-content: space-between; gap: 5px; padding: 4px; border-radius: 18px; }
  button { color: inherit; border: 0; padding: 8px; background: transparent; font: inherit; cursor: pointer; position: relative; }
</style>
