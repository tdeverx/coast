<!-- One main action, up to three icons, then More. Nothing else is ever added to the row. -->
<script lang="ts">
  import Button from '../../components/Button.svelte';
  import Menu from '../../components/internal/ButtonRenderer.svelte';
  import { split, type Hero } from './hero';
  let { hero, upward = false, only, out = 3, onprimary, onaction }: { hero: Hero; out?: number; upward?: boolean; only?: 'primary' | 'rest'; onprimary?: (e: MouseEvent) => void; onaction?: (label: string) => void } = $props();
  const sets = $derived(split(hero, out));
  let flipped = $state<Record<string, boolean>>({});
  const on = (label: string, start?: boolean) => flipped[hero.id + label] ?? !!start;
</script>
<div class="actions" role="group" aria-label={`Actions for ${hero.title}`}>
  {#if hero.primary && only !== 'rest'}<Button actionSize="regular" busy={hero.primary.busy} contentSpec={{ text: hero.primary.text, icon: hero.primary.icon }} onclick={e => onprimary?.(e)} />{/if}
  {#if only !== 'primary'}
    {#each sets.out as action (hero.id + action.label)}<Button actionSize="regular" finish="clear" iconShape="circle" active={on(action.label, action.on)} contentSpec={{ icon: action.icon, label: action.label }} onclick={() => { flipped[hero.id + action.label] = !on(action.label, action.on); onaction?.(action.label); }} />{/each}
    {#if sets.more.length}<Menu menu actionSize="regular" finish="clear" iconShape="circle" icon="more" label="More" align="start" {upward}>{#each sets.more as action (action.label)}<Menu item icon={action.icon} onclick={() => onaction?.(action.label)}>{action.label}</Menu>{/each}</Menu>{/if}
  {/if}
</div>
<style>.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-width: 0; }</style>
