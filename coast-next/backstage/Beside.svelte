<!-- What opens beside Backstage: the settings of one thing, and what is opened from there. -->
<script lang="ts">
  import { blockOf } from '../automations/blocks';
  import { find } from '../automations/steps';
  import { Side, screen, type SidePage } from '../../coastal';
  import Detail from './Detail.svelte';
  import type { Stage } from './stage.svelte';
  import { rooms } from './things.svelte';
  let { stage, open }: { stage: Stage; open: boolean } = $props();
  const stepOf = (id: string) => { const found = stage.auto && find(stage.auto.steps, id); return found ? blockOf(found.list[found.at]!.block).as : 'Step'; };
  const titleOf = (id: string) => id.startsWith('step/') ? stepOf(id.slice(5)) : id.startsWith('place/') ? 'Add a step' : id.startsWith('start/') ? 'What starts it' : id.startsWith('auto/') ? stage.hub.running.automations.one(id.slice(5))?.name ?? '' : id === 'backstage' ? 'Backstage' : id === 'needs' ? 'Needs you' : id.startsWith('room/') ? rooms.find((one) => `room/${one.id}` === id)!.name : id.startsWith('hook/') ? 'Webhook' : stage.thing(id)?.name ?? '';
  const pageOf = (id: string): SidePage => ({ id, title: titleOf(id), art: stage.thing(id)?.shape === 'wide' ? stage.thing(id)!.art : undefined, content: detail });
  const page = $derived(stage.trail[0] ? pageOf(stage.trail[0]) : undefined), deeper = $derived(stage.trail.length > 1 ? pageOf(stage.trail.at(-1)!) : undefined);
</script>

{#snippet detail(_: boolean, page: SidePage)}<Detail id={page.id} {stage} />{/snippet}
<Side label="Backstage" preview={stage.preview} {open} onclose={screen.narrow || stage.at.n === 6 ? stage.close : undefined} {page} {deeper} back={deeper ? stage.back : undefined}>{#snippet children()}{/snippet}</Side>
