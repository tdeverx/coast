<!-- What every chart sits in: its name, the number, the plot, and the same numbers as a table. -->
<script lang="ts">
  import type { Snippet } from 'svelte'; import { fade } from 'svelte/transition';
  import Roll from './Roll.svelte'; import type { Table } from './scale';
  let { title, value, note, empty, table, asTable = false, plain = false, tools, lead, foot, children }: { title: string; value: string; note: string; empty?: string; table: Table; asTable?: boolean; /** No plate, for things that are already an object. */ plain?: boolean; tools?: Snippet; lead?: Snippet; foot?: Snippet; children: Snippet } = $props();
</script>
<section class="chart frame" class:plain aria-label={title}>
  <header><h2>{title}</h2><div class="tools">{@render tools?.()}</div></header>
  <div class="read"><div class="said"><strong><Roll value={empty ? '0' : value} /></strong><p aria-live="polite">{empty ?? note}</p></div>{#if !empty}{@render lead?.()}{/if}</div>
  {#if asTable}
    <div class="sheet" in:fade={{ duration: 160 }}><table><caption>{title}</caption><thead><tr>{#each table.head as h}<th scope="col">{h}</th>{/each}</tr></thead><tbody>{#each table.rows as r}<tr>{#each r as c, i}{#if i}<td>{c}</td>{:else}<th scope="row">{c}</th>{/if}{/each}</tr>{/each}</tbody></table></div>
  {:else}<div class="body" class:none={!!empty}>{@render children()}{#if foot}<div class="foot">{@render foot()}</div>{/if}</div>{/if}
</section>
<style>
  .frame { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; align-content: start; min-width: 0; padding: 20px; border-radius: 24px; background: var(--chart-surface); backdrop-filter: blur(28px) saturate(1.3); box-shadow: var(--chart-glass-edge), 0 18px 50px rgb(0 0 0 / .28); }
  .plain { padding: 0; background: none; backdrop-filter: none; box-shadow: none; } .plain::before { content: ''; position: absolute; z-index: -1; left: -60px; top: -40px; width: min(520px, 100%); height: 230px; background: radial-gradient(closest-side, rgb(0 0 0 / .42), transparent); pointer-events: none; } .plain { isolation: isolate; } .plain :is(header h2, .read, .foot) { text-shadow: 0 1px 3px rgb(0 0 0 / .55), 0 2px 18px rgb(0 0 0 / .65); } .plain p { color: rgb(255 255 255 / .86); } .plain .foot { --chart-quiet: rgb(255 255 255 / .86); } .plain .sheet { padding: 8px 16px; border-radius: 16px; background: var(--chart-surface); box-shadow: var(--chart-glass-edge); }
  header { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 40px; }
  h2 { font: var(--chart-title); margin: 0; white-space: nowrap; } .tools { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .read { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; height: 68px; }
  .said { min-width: 0; } strong { display: block; font: var(--chart-number); letter-spacing: -.035em; white-space: nowrap; }
  p { margin: 4px 0 0; font: var(--chart-label); color: var(--chart-quiet); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .body { min-width: 0; display: grid; gap: 16px; } .body > :global(*) { min-width: 0; }
  .none { pointer-events: none; }
  .sheet { max-height: 340px; overflow: auto; scrollbar-width: thin; scrollbar-color: rgb(255 255 255 / .25) transparent; } table { width: 100%; border-collapse: collapse; font: var(--chart-tick); } caption { position: absolute; clip-path: inset(50%); }
  th, td { text-align: end; padding: 9px 8px; white-space: nowrap; } th:first-child { text-align: start; } thead th { position: sticky; top: 0; color: var(--chart-quiet); background: rgb(16 18 25); } tbody tr { box-shadow: inset 0 1px var(--chart-hair); } td, tbody th { font: var(--chart-label); font-size: 13px; }
  @media (max-width: 560px) { .plain { padding: 8px 8px 0; } .frame:not(.plain) { padding: 16px; border-radius: 22px; } header { flex-wrap: wrap; } }
</style>
