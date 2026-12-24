<!-- Not part of Coast: step through the ideas, and flip each between its two takes. -->
<script lang="ts">
  import Button from '../../components/Button.svelte'; import SegmentedControl from '../../components/SegmentedControl.svelte'; import { liquidGlass } from '../../components/internal/glass.ts'; import { useMoves } from '../../system/feel'; import { useCoast } from '../demo/coast.svelte'; import { sceneOf, scenes, useBrowse, type Way } from './browse.svelte';
  const coast = useCoast(), browse = useBrowse(), moves = useMoves(), at = $derived(scenes.findIndex(s => s.id === sceneOf(coast.app.now.page)));
  const step = (by: number) => browse.visit(scenes[at < 0 ? by > 0 ? 0 : scenes.length - 1 : (at + by + scenes.length) % scenes.length].id);
  $effect(() => { history.replaceState(null, '', `#${at < 0 ? 'home' : scenes[at].id}-${browse.way}`); });
</script>
<svelte:window onkeydown={e => { if ((e.target as HTMLElement).closest('input, textarea') || e.metaKey || e.ctrlKey) return; if (e.key === '[') step(-1); if (e.key === ']') step(1); }} />
<div class="bar"><i use:liquidGlass={{ variant: 'clear' }}></i><Button actionSize="small" iconShape="circle" finish="clear" contentSpec={{ icon: 'left', label: 'Idea before' }} onclick={() => step(-1)} />{#key at}<strong in:moves.pop aria-live="polite">{scenes[at]?.name ?? 'For You'}</strong>{/key}<Button actionSize="small" iconShape="circle" finish="clear" contentSpec={{ icon: 'right', label: 'Next idea' }} onclick={() => step(1)} />
  {#if at >= 0}<SegmentedControl label="Take" value={browse.way} onchange={v => browse.way = v as Way} options={[{ value: 'full', label: 'Full' }, { value: 'beside', label: 'Beside' }]} />{/if}</div>
<style>.bar { position: fixed; z-index: 20; left: 50%; bottom: 16px; translate: -50% 0; display: flex; align-items: center; gap: 4px; padding: 4px; border-radius: 99px; } i { position: absolute; inset: 0; border-radius: inherit; background: rgb(12 14 20 / .72); backdrop-filter: blur(12px); } .bar > :global(:not(i)) { position: relative; } strong { width: 96px; text-align: center; font: var(--title); }</style>
