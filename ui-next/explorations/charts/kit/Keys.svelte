<!-- The key to the colours, doubling as the breakdown and the filter. Icon and name carry identity; colour only helps. -->
<script lang="ts" generics="T extends { id: string; name: string; colour: string }">
  import type { Snippet } from 'svelte'; import Roll from './Roll.svelte';
  let { items, values, format, only = $bindable(null), icon }: { items: T[]; values: number[]; format: (v: number) => string; only?: string | null; icon?: Snippet<[T]> } = $props();
</script>
<div class="keys" role="group" aria-label="Show only">
  {#each items as item, i (item.id)}
    <button type="button" aria-pressed={only === item.id} class:off={only !== null && only !== item.id} class:nil={!values[i]} style:--c={item.colour} onclick={() => only = only === item.id ? null : item.id}>
      <i>{@render icon?.(item)}</i><span><b>{item.name}</b><em><Roll value={values[i] ? format(values[i]) : '0'} /></em></span>
    </button>
  {/each}
</div>
<style>
  .keys { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px; }
  button { position: relative; display: flex; align-items: center; gap: 8px; padding: 8px; min-width: 0; border: 0; border-radius: 14px; text-align: start; color: inherit; background: rgb(255 255 255 / .05); box-shadow: inset 0 0 0 .5px rgb(255 255 255 / .1); cursor: pointer; transition: opacity var(--move), background var(--action-feedback, .16s ease), scale var(--move); }
  button:hover { background: rgb(255 255 255 / .1); } button:active { scale: .97; } button[aria-pressed=true] { background: rgb(255 255 255 / .16); } .off { opacity: .45; } .nil i { background: var(--chart-empty); color: var(--chart-quiet); }
  i { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 9px; background: var(--c); color: #fff; } i :global(svg) { width: 16px; height: 16px; }
  span { display: grid; min-width: 0; } b { font: var(--chart-tick); color: var(--chart-quiet); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } em { font: var(--chart-label); font-weight: 750; font-size: 13px; line-height: 18px; font-style: normal; white-space: nowrap; }
  @container (max-width: 640px) { .keys { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
</style>
