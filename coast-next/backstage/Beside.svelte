<!-- What opens beside Backstage: the settings of one thing, and what is opened from there. -->
<script lang="ts">
  import { Side, screen, type SidePage } from '../../coastal';
  import Detail from './Detail.svelte';
  import type { Stage } from './stage.svelte';
  import { rooms } from './things.svelte';
  let { stage, open }: { stage: Stage; open: boolean } = $props();
  const titleOf = (id: string) => id === 'backstage' ? 'Backstage' : id === 'needs' ? 'Needs you' : id.startsWith('room/') ? rooms.find((one) => `room/${one.id}` === id)!.name : id.startsWith('hook/') ? 'Webhook' : stage.thing(id)?.name ?? '';
  const pageOf = (id: string): SidePage => ({ id, title: titleOf(id), art: stage.thing(id)?.shape === 'wide' ? stage.thing(id)!.art : undefined, content: detail });
  const page = $derived(stage.trail[0] ? pageOf(stage.trail[0]) : undefined), deeper = $derived(stage.trail.length > 1 ? pageOf(stage.trail.at(-1)!) : undefined);
</script>

{#snippet detail(_: boolean, page: SidePage)}<Detail id={page.id} {stage} />{/snippet}
<Side label="Backstage" {open} onclose={screen.narrow || stage.at.n === 6 ? stage.close : undefined} {page} {deeper} back={deeper ? stage.back : undefined}>{#snippet children()}{/snippet}</Side>
