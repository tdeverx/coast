<!-- A theme as a small painted sign: three rounds in each other, the secondary outside, the primary in it, the controls in the middle. Paint, not glass, for where there are many or they move. -->
<script lang="ts">
  import type { Theme } from '../../coastal';
  import { paint } from './shared';
  let { theme }: { theme: Theme } = $props();
</script>

<span class="chip" style:--two={paint(theme.secondary, 30)} style:--one={paint(theme.primary, 30)} style:--three={paint(theme.controls, 30)}><span><span></span></span></span>

<style>
  .chip, .chip span { display: grid; place-items: center; border-radius: var(--radius-round); box-shadow: inset 0 0 0 var(--size-line) color-mix(in srgb, var(--ink) var(--opacity-quiet), transparent); }
  .chip { width: 100%; aspect-ratio: var(--shape-square); background: var(--two); }
  .chip > span { width: 64%; height: 64%; background: var(--one); }
  .chip > span > span { width: 50%; height: 50%; background: var(--three); }
</style>
