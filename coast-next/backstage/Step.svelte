<!-- What a step of the automation on the canvas can be set to, or what can come in at a place. The same blocks and the same options as on the older canvas. -->
<script lang="ts">
  import { Cell, Cells, type FlowPlace } from '../../coastal';
  import { blockOf, blocks, groups, open } from '../automations/blocks';
  import Options from '../automations/Options.svelte';
  import { against, againstAt, find, made, put, take, troubles, type Step } from '../automations/steps';
  import type { Stage } from './stage.svelte';
  let { id, stage }: { id: string; stage: Stage } = $props();
  const [kind, of, way] = $derived(id.split('/')), one = $derived(stage.auto), may = $derived(stage.hub.running.automations.may(undefined));
  const offered = $derived(open(blocks, may)), wrong = $derived(one && troubles(one.steps)), place = $derived<FlowPlace>({ after: of!, way: way || undefined });
  const found = $derived(one && kind === 'step' ? find(one.steps, of!) : undefined);
  // What was taken out stays in sight until the side has closed.
  let last: Step | undefined;
  const step = $derived((last = found?.list[found.at] ?? last));
  /** What else can stand there: of the same sort, with the same ways on. */
  const others = $derived.by(() => { if (!step || !found) return []; const block = blockOf(step.block); return offered.filter((other) => other.as === block.as && !against(other, found.before) && JSON.stringify(other.ways) === JSON.stringify(block.ways)); });
  const swap = (to: string) => { if (step && found && to !== step.block) stage.change(() => { const next = made(to, { may }); found.list[found.at] = { ...next, id: step.id, ways: next.ways && step.ways }; }); };
</script>

{#if kind === 'step'}{#if step}<Options {step} trouble={wrong?.get(step.id)} {others} {may} onswap={swap} onremove={step.id === one?.steps[0]?.id ? undefined : () => stage.change(() => { take(one!.steps, step.id); stage.close(); })} />{/if}
{:else if kind === 'start'}<Cells label="What starts it">{#each offered.filter(({ as }) => as === 'When') as block (block.id)}<Cell icon={block.icon} label={block.label} onclick={() => stage.change(() => { const first = made(block.id, { may }); one!.steps = [first]; stage.trail = [`step/${first.id}`]; })} />{/each}</Cells>
{:else if one}{#each groups as group (group)}{@const fit = find(one.steps, of!) ? offered.filter((block) => block.as === group && !againstAt(block, one.steps, place)) : []}
  {#if fit.length}<Cells title={group}>{#each fit as block (block.id)}<Cell icon={block.icon} label={block.label} onclick={() => stage.change(() => { stage.trail = [`step/${put(one.steps, place, block.id, may).id}`]; })} />{/each}</Cells>{/if}
{/each}{/if}
