<!-- NEW. The main action and the status line as one thing: it fills as you go, in the
     thing's own divisions, and says what is left. -->
<script lang="ts">
  import { liquidGlass } from '../../components/internal/glass.ts';
  import Label from '../../components/Label.svelte'; import Faces from '../Faces.svelte';
  import type { Hero } from './hero'; import Meter from './Meter.svelte';
  let { hero, onclick }: { hero: Hero; onclick?: () => void } = $props();
  const text = $derived(hero.primary?.text ?? hero.line.text ?? '');
</script>
{#if text}<svelte:element this={hero.primary ? 'button' : 'div'} type={hero.primary ? 'button' : undefined} class="fill" {onclick} role={hero.primary ? undefined : 'status'}>
  <i class="glass" use:liquidGlass={{ variant: 'clear' }}></i><span class="flood" data-state={hero.line.state}><Meter line={hero.line} thick={52} /></span>
  <span class="over"><Label scale="regular" {text} icon={hero.primary?.icon} />{#if hero.primary && hero.line.text}<em>{hero.line.text}</em>{/if}{#if hero.line.riders}<Faces list={hero.line.riders} size={26} />{/if}</span>
</svelte:element>{/if}
<style>
  .fill { position: relative; display: block; width: 100%; height: 52px; padding: 0; border: 0; border-radius: 26px; background: none; color: #fff; text-align: start; overflow: hidden; } button.fill { cursor: pointer; }
  .glass, .flood { position: absolute; inset: 0; border-radius: inherit; overflow: hidden; } .flood { opacity: .24; transition: opacity var(--action-feedback); } .fill:hover .flood { opacity: .4; } .flood :global(.meter) { gap: 1.5px; } .flood :global(i) { background: rgb(255 255 255 / .16) !important; } .flood[data-state=live] { opacity: .34; } .flood[data-state=date] { opacity: .12; }
  .over { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 14px; height: 100%; padding-inline: 18px; } em { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 650 12px/16px var(--font-sans); color: var(--soft-ink); font-variant-numeric: tabular-nums; }
</style>
