<!-- NEW. Glass rows that open something. The highlight is one object that travels
     between rows, the way the approved segmented pill does. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Plate from '../../shared/Plate.svelte';
  import Label from '../../../components/Label.svelte';
  import Icon, { type IconName } from '../../../components/internal/Icon.svelte';
  type Row = { label: string; icon: IconName; note?: string; end?: Snippet; current?: boolean; onclick?: (e: MouseEvent) => void };
  let { rows, touch = false }: { rows: Row[]; touch?: boolean } = $props();
  let box = $state<HTMLElement>(), at = $state<{ y: number; h: number } | null>(null);
  const settle = () => {
    const now = box?.querySelector<HTMLElement>('[aria-current]');
    at = now ? { y: now.offsetTop, h: now.offsetHeight } : null;
  };
  const move = (e: Event) => { const b = (e.target as HTMLElement).closest('button'); if (b) at = { y: b.offsetTop, h: b.offsetHeight }; };
  $effect(() => { rows; settle(); });
</script>
<Plate>
  <div class="rows" class:touch bind:this={box} role="presentation" onpointerover={move} onfocusin={move} onpointerleave={settle} onfocusout={settle}>
    <i class="glow" class:show={!!at} style:translate={`0 ${at?.y ?? 0}px`} style:height={`${at?.h ?? 0}px`}></i>
    {#each rows as row (row.label)}
      <button type="button" class="menu-row" aria-current={row.current ? 'page' : undefined} onclick={row.onclick}>
        <Label scale="small" spacing="field" text={row.label} icon={row.icon} />
        <span class="end">{#if row.end}{@render row.end()}{:else if row.note}<em>{row.note}</em>{/if}{#if row.onclick && !row.current}<Icon name="right" />{/if}</span>
      </button>
    {/each}
  </div>
</Plate>
<style>
  .rows { position: relative; display: grid; padding: 3px; }
  button { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; height: 40px; padding: 0 10px 0 10px; border: 0; background: none !important; border-radius: 15px; cursor: pointer; }
  .touch button { height: 44px; }
  .end { display: flex; align-items: center; gap: 8px; min-width: 0; } .end :global(svg) { width: 14px; height: 14px; opacity: .45; }
  em { font: var(--detail); color: var(--quiet-ink); }
  .glow { position: absolute; inset-inline: 3px; top: 0; border-radius: 15px; background: rgb(255 255 255 / .09); opacity: 0; transition: translate var(--move), height var(--move), opacity var(--action-feedback); }
  .glow.show { opacity: 1; }
  @media (pointer: coarse) { button { height: 44px; } }
</style>
