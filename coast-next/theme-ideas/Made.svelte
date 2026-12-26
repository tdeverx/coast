<!-- One piece made of one of a theme's three materials, whatever page it stands on. `controls` only comes up under a finger in the real thing, so here it stands still to be looked at. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Surface, Themed, type Slot, type Theme } from '../../coastal';
  import { allOf } from './shared';
  let { theme, part: slot, shape = 'round', size = 'control', fit = true, nest = false, label, pressed, onclick, children }: {
    theme: Theme; part: Slot; shape?: 'corner' | 'round' | 'circle' | 'pill'; size?: 'small' | 'control' | 'row' | 'panel'; fit?: boolean; nest?: boolean | 'tight'; label?: string; pressed?: boolean; onclick?: (event: MouseEvent) => void; children?: Snippet;
  } = $props();
</script>

<Themed theme={allOf(theme[slot])}><Surface material={slot === 'secondary' ? 'glass' : 'clear'} {shape} {size} {fit} {nest} {label} {pressed} {onclick}>{@render children?.()}</Surface></Themed>
