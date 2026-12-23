<!-- The hero once you scroll past it: same cover, same name, same main action, same line. -->
<script lang="ts">
  import { liquidGlass } from '../../../components/internal/glass.ts';
  import type { Hero } from '../model';
  import Cover from './Cover.svelte'; import Actions from './Actions.svelte'; import Meter from './Meter.svelte';
  let { hero, show, phone }: { hero: Hero; show: boolean; phone: boolean } = $props();
</script>
<div class="docked" class:show inert={!show} style:--tint={hero.tint}>
  <span class="face" use:liquidGlass={{ variant: 'clear' }}></span>
  <div class="in">{#if hero.cover}<Cover cover={hero.cover} />{/if}<span class="two"><strong>{hero.title}</strong>{#if hero.line.text}<span>{hero.line.text}</span>{/if}</span><Actions {hero} only="primary" /></div>
  <Meter line={hero.line} thick={2} />
</div>
<style>
  .docked { position: fixed; z-index: 30; inset: 0 0 auto; translate: 0 -110%; transition: translate var(--move); color: #fff; } .show { translate: 0 0; }
  .face { position: absolute; inset: 0; background: color-mix(in srgb, var(--night) 66%, transparent); backdrop-filter: blur(22px) saturate(1.3); }
  .in { --edge: 40px; --cover-radius: 6px; position: relative; display: flex; align-items: center; gap: 14px; height: 68px; padding-inline: var(--page); } .in > .two { flex: 1; }
  .docked > :global(.meter) { position: relative; }
</style>
