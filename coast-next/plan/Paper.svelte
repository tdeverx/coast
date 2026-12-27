<!-- The party as a ticket, as wide as the sidebar: what is on, when, and who comes. The kit's `Stub` round the one `Card`. A concept. -->
<script lang="ts">
  import { Card, Stub, type Face } from '../../coastal';
  import { wide } from '../spruce/data';
  import type { Plan } from './plan.svelte';
  let { plan, faces = plan.faces, onclick }: { plan: Plan; faces?: Face[]; onclick?: () => void } = $props();
  const first = $derived(plan.titles[0]), art = $derived(first ? wide(first) : undefined);
</script>

<div class="paper"><Stub day={plan.when} line={plan.over} {art} faces={faces.slice(0, 5)}><Card name={plan.name} {art} icon="film" shape="wide" caption="inside" {onclick} /></Stub></div>

<style>
  .paper { --size-card: calc((var(--size-panel) - 2 * var(--space-nest)) / (var(--shape-wide))); --outer-card: var(--size-card); }
</style>
