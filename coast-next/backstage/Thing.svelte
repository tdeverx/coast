<!-- One thing of Backstage: a card in a row or a grid, or a line in a list. Every way draws it with this. -->
<script lang="ts">
  import { Card, Cell, screen } from '../../coastal';
  import type { Stage } from './stage.svelte';
  import type { Thing } from './things.svelte';
  let { one, stage, line = false, grid = false, next = false, onclick = () => stage.open(one.id) }: { one: Thing; stage: Stage; line?: boolean; /** In a grid, which on a phone is two wide. */ grid?: boolean; /** Says when it runs next, not how it is. */ next?: boolean; onclick?: () => void } = $props();
  const open = $derived(stage.trail.includes(one.id) || (!!stage.auto && one.id === `auto/${stage.auto.id}`));
</script>

{#if line}<Cell icon={one.art ? undefined : one.icon} art={one.art} tone={one.tone} label={one.name} value={next ? one.next : one.says} opens {open} {onclick} />
{:else}<Card shape={one.shape ?? 'square'} size={one.shape === 'wide' || (grid && screen.phone) ? 'card' : 'small'} art={one.art} icon={one.icon} name={one.name} line={one.says} caption as={open ? 'near' : undefined} {onclick} />{/if}
