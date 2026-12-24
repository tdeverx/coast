<!-- One automation: what is worth changing in a list, and all of it on a canvas. Both set the same things. -->
<script lang="ts">
  import { Button, Cell, Cells, Empty, Field, Flow, flat, Page, passed, Picker, Section, Segmented, Stack, Swap, Switch, type FlowPlace } from '../../coastal';
  import { untrack } from 'svelte';
  import { from } from '../for-you/media';
  import { people } from '../hub/people';
  import type { Automation, Automations } from './automations.svelte';
  import Block from './Block.svelte';
  import { blockOf, blocks, groups } from './blocks';
  import OptionLine from './OptionLine.svelte';
  import { against, againstAt, find, lacks, made, plain, put, take, troubles, type Step } from './steps';
  let { one, automations, onback, onopen }: { one: Automation; automations: Automations; onback: () => void; onopen: (id: string) => void } = $props();
  let view = $state(untrack(() => (plain(one.steps).length ? 'list' : 'canvas'))), looked: string | undefined = $state();
  /** How it was before each change, to go back to. */
  let before = $state.raw<string[]>([]);
  const change = (does: () => void) => { before = [...before, JSON.stringify(one.steps)]; looked = undefined; does(); };
  const undo = () => { one.steps = JSON.parse(before.at(-1)!) as Step[]; before = before.slice(0, -1); };

  const few = $derived(plain(one.steps)), wrong = $derived(troubles(one.steps)), missing = $derived(lacks(one.steps));
  const run = $derived(one.runs.find(({ id }) => id === looked)), lit = $derived(run && passed(one.steps, run.ways));
  const did = $derived(automations.runs ? one.runs : []);
  const starts = blocks.filter(({ as }) => as === 'When');
  /** What else can stand where a step stands: of the same sort, with the same ways on. */
  const others = (step: Step) => {
    const block = blockOf(step.block), stood = find(one.steps, step.id)!.before;
    return blocks.filter((other) => other.as === block.as && !against(other, stood) && JSON.stringify(other.ways) === JSON.stringify(block.ways));
  };
  const swap = (step: Step, to: string) => { if (to !== step.block) change(() => { const { list, at } = find(one.steps, step.id)!; const next = made(to); list[at] = { ...next, ways: next.ways && step.ways }; }); };
  const titles = from(0).map(({ id, name, tall }) => ({ value: id, label: name, art: tall })), who = people.filter(({ id }) => id !== 'backstage').map(({ id, name, face }) => ({ value: id, label: name, art: face }));
  const said = $derived(!automations.runs ? 'Coast can’t run this yet. What you set is kept.' : missing);
</script>

{#snippet choose()}<Segmented label="How to look at it" options={[{ value: 'list', label: 'Settings', icon: 'sliders' }, { value: 'canvas', label: 'Canvas', icon: 'layers' }]} bind:value={view} />{/snippet}

{#snippet add(place: FlowPlace)}
  {#each groups as group (group)}{@const fit = blocks.filter((block) => block.as === group && !againstAt(block, one.steps, place))}
    {#if fit.length}<Cell heading label={group} />{/if}
    {#each fit as block (block.id)}<Cell icon={block.icon} label={block.label} onclick={() => change(() => put(one.steps, place, block.id))} />{/each}
  {/each}
{/snippet}
{#snippet firsts()}{#each starts as block (block.id)}<Cell icon={block.icon} label={block.label} onclick={() => change(() => { one.steps = [made(block.id)]; })} />{/each}{/snippet}

{#snippet list()}
  <Stack across="columns">
    <Stack>
      <Cells label={one.name} message={said}>
        <Cell icon="play" label="On" disabled={!!missing}><Switch bind:on={one.on} /></Cell>
        <Picker icon="shield" label="Acts" bind:value={one.how} options={[{ value: 'try', label: 'Only tries it out', line: 'Writes down what it would do' }, { value: 'ask', label: 'Asks an admin first' }, { value: 'does', label: 'By itself' }]} />
        {#if !one.ready}<Cell icon="uppercase" label="Name"><Field bind:value={one.name} required /></Cell>{/if}
      </Cells>
      <Cells title="Leave out">
        <Picker icon="friends" label="People" empty="Nobody" options={who} bind:value={one.skips.people} />
        <Picker icon="film" label="Titles" empty="None" options={titles} bind:value={one.skips.titles} />
      </Cells>
    </Stack>
    <Stack>
      {#if few.length}<Cells title="Timing and limits">{#each few as { step, option, label } (`${step.id} ${option.id}`)}<OptionLine {step} {option} {label} />{/each}</Cells>{/if}
      <Cells>
        <Cell icon="copy" label="Make a copy" onclick={() => onopen(automations.copy(one))} />
        {#if one.ready}<Cell icon="retry" label="Back to the default" onclick={() => change(() => automations.reset(one))} />
        {:else}<Cell icon="trash" label="Delete" danger onclick={() => { onback(); automations.drop(one.id); }} />{/if}
      </Cells>
    </Stack>
    <Cells title="What it did" message={did.length ? undefined : 'Nothing yet.'}>
      {#each did as run (run.id)}<Cell icon="history" label={run.title} line={run.line} value={run.when} opens onclick={() => { looked = run.id; view = 'canvas'; }} />{/each}
    </Cells>
  </Stack>
{/snippet}

{#snippet canvas()}
  <Stack>
    <Stack across="wrap">
      <Button icon="undo" label="Undo" disabled={!before.length} onclick={undo} />
      {#if run}<Button icon="close" label={`${run.title}, ${run.when}`} onclick={() => (looked = undefined)} />{/if}
    </Stack>
    {#if one.steps.length}
      <Flow label={`${one.name}, step by step`} steps={one.steps} {lit} {add}>
        {#snippet children(step)}<Block {step} trouble={wrong.get(step.id)} others={others(step)} onswap={(to) => swap(step, to)} onremove={step === one.steps[0] ? undefined : () => change(() => take(one.steps, step.id))} />{/snippet}
      </Flow>
    {:else}<Empty icon="sparkle" title="What starts it?"><Button tinted icon="plus" label="Choose" menu={firsts} /></Empty>{/if}
  </Stack>
{/snippet}

<Page>
  <Section title={one.name} list="whole" shown={view} end={choose}>
    {#snippet children(shown)}{#if shown === 'canvas'}{@render canvas()}{:else}{@render list()}{/if}{/snippet}
  </Section>
</Page>
