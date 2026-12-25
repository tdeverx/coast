<!-- One automation: what is worth changing in a list, and all of it on a canvas. Both set the same things. -->
<script lang="ts">
  import { Button, Cell, Cells, Empty, Field, Flow, flat, Page, passed, Picker, Section, Segmented, Stack, Swap, Switch, type Beside, type FlowPlace } from '../../coastal';
  import { untrack } from 'svelte';
  import { from } from '../for-you/media';
  import { people } from '../hub/people';
  import type { Hub } from '../hub/sidebar.svelte';
  import type { Automation, Automations } from './automations.svelte';
  import Block from './Block.svelte';
  import { blockOf, blocks, groups, open } from './blocks';
  import Options from './Options.svelte';
  import OptionLine from './OptionLine.svelte';
  import Watching from './Watching.svelte';
  import { against, againstAt, find, lacks, made, plain, put, take, touches, troubles, type Step } from './steps';
  let { hub, one, automations, who, onback, onopen }: { /** Its sidebar holds what the step on the canvas can be set to. */ hub: Hub; one: Automation; automations: Automations; /** The member it belongs to, when they are the one looking. */ who?: string; onback: () => void; onopen: (id: string) => void } = $props();
  let view = $state(untrack(() => (plain(one.steps).length || (who && [...touches(one.steps)].some((scope) => !automations.may(who).has(scope))) ? 'list' : 'canvas'))), looked: string | undefined = $state();
  /** How it was before each change, to go back to. */
  let before = $state.raw<string[]>([]);
  const change = (does: () => void) => { before = [...before, JSON.stringify(one.steps)]; looked = undefined; does(); };
  const undo = () => { one.steps = JSON.parse(before.at(-1)!) as Step[]; before = before.slice(0, -1); };

  const few = $derived(plain(one.steps)), wrong = $derived(troubles(one.steps)), missing = $derived(lacks(one.steps));
  const run = $derived(one.runs.find(({ id }) => id === looked)), lit = $derived(run && passed(one.steps, run.ways));
  const did = $derived(automations.runs ? one.runs : []);
  const may = $derived(automations.may(who)), offered = $derived(open(blocks, may));
  const starts = $derived(offered.filter(({ as }) => as === 'When'));
  /** What else can stand where a step stands: of the same sort, with the same ways on. */
  const others = (step: Step) => {
    const block = blockOf(step.block), stood = find(one.steps, step.id)!.before;
    return offered.filter((other) => other.as === block.as && !against(other, stood) && JSON.stringify(other.ways) === JSON.stringify(block.ways));
  };
  const swap = (step: Step, to: string) => { if (to !== step.block) change(() => { const { list, at } = find(one.steps, step.id)!; const next = made(to, { may }); list[at] = { ...next, id: step.id, ways: next.ways && step.ways }; }); };
  const titles = from(0).map(({ id, name, tall }) => ({ value: id, label: name, art: tall })), everyone = people.map(({ id, name, face }) => ({ value: id, label: name, art: face }));
  const still = $derived(who ? [...touches(one.steps)].some((scope) => !may.has(scope)) : !automations.mine(one)), shares = $derived(flat(one.steps).find(({ block }) => block === 'share'));
  const acts = $derived([{ value: 'try', label: 'Only tries it out', line: one.needed ? 'Coast keeps its default timing' : 'Writes down what it would do' }, ...(one.about === 'tasks' || who ? [] : [{ value: 'ask', label: 'Asks an admin first' }]), { value: 'does', label: 'By itself' }]);
  const said = $derived(still ? (who ? 'You can turn it on, but not change it.' : one.by ? `${people.find(({ id }) => id === one.by)!.name} made this, and it only acts for them.` : 'Only the owner can change this.') : automations.state(one) === 'Default timing' ? 'Coast keeps doing this on its default timing.' : !automations.runs ? 'Coast can’t run this yet. What you set is kept.' : missing);

  /** What the sidebar is about: a step, a place where one can come in, or what starts it. */
  type Of = string | FlowPlace;
  let at: Of | undefined = $state.raw();
  const START = 'start';
  const look = (to: Of) => { at = JSON.stringify(to) === JSON.stringify(at) ? undefined : to; };
  type Panel = Beside & { step?: Step; place?: FlowPlace };
  const panel = $derived.by((): Panel | undefined => {
    if (view !== 'canvas' || at === undefined) return;
    const rest = { content: beside, preview: one.steps.length ? small : undefined, gone: () => { at = undefined; } };
    if (at === START) return one.steps.length ? undefined : { id: START, title: 'What starts it', ...rest };
    if (typeof at === 'object') return find(one.steps, at.after) && { id: `after ${at.after} ${at.way ?? ''}`, title: 'Add a step', place: at, ...rest };
    const step = find(one.steps, at), now = step?.list[step.at];
    return now && { id: now.id, title: blockOf(now.block).as, step: now, ...rest };
  });
  $effect(() => { const now = panel; untrack(() => { hub.beside = now; }); });
  $effect(() => () => { hub.beside = undefined; });
</script>

{#snippet choose()}<Stack across="wrap">
  <Segmented label="How to look at it" options={[{ value: 'list', label: 'Settings', icon: 'sliders' }, { value: 'canvas', label: 'Canvas', icon: 'layers' }]} bind:value={view} />
  <Swap fit id={view} what={view === 'canvas'}>{#snippet children(canvas)}{#if canvas}<Stack across="wrap">
    {#if !still}<Button bare icon="undo" label="Undo" disabled={!before.length} onclick={undo} />{/if}
    {#if run}<Button icon="close" label={`${run.title}, ${run.when}`} onclick={() => (looked = undefined)} />{/if}
  </Stack>{/if}{/snippet}</Swap>
</Stack>{/snippet}

{#snippet add(place: FlowPlace)}
  {#each groups as group (group)}{@const fit = find(one.steps, place.after) ? offered.filter((block) => block.as === group && !againstAt(block, one.steps, place)) : []}
    {#if fit.length}<Cells title={group}>{#each fit as block (block.id)}<Cell icon={block.icon} label={block.label} onclick={() => change(() => { at = put(one.steps, place, block.id, may).id; })} />{/each}</Cells>{/if}
  {/each}
{/snippet}
{#snippet beside(_: boolean, page: Panel)}
  {#if page.step}{@const step = page.step}<Options {step} trouble={wrong.get(step.id)} others={find(one.steps, step.id) ? others(step) : []} {still} {may} onswap={(to) => swap(step, to)} onremove={step.id === one.steps[0]?.id ? undefined : () => change(() => { take(one.steps, step.id); at = undefined; })} />
  {:else if page.place}<Stack>{@render add(page.place)}</Stack>
  {:else}<Cells label={page.title}>{#each starts as block (block.id)}<Cell icon={block.icon} label={block.label} onclick={() => change(() => { const first = made(block.id, { may }); one.steps = [first]; at = first.id; })} />{/each}</Cells>{/if}
{/snippet}
{#snippet flow(low: boolean)}
  <Flow label={`${one.name}, step by step`} steps={one.steps} {lit} {low} {at} onadd={still ? undefined : look}>
    {#snippet children(step)}<Block {step} trouble={wrong.get(step.id)} open={at === step.id} onopen={() => look(step.id)} />{/snippet}
  </Flow>
{/snippet}
{#snippet small()}{@render flow(true)}{/snippet}

{#snippet list()}
  <Stack across="columns">
    <Stack>
      <Cells label={one.name} message={said}>
        {#if still}
          {#if who || one.by}<Cell icon="play" label="On" disabled={!!missing}><Switch bind:on={one.on} /></Cell>{:else}<Cell icon="play" label="On" value={automations.state(one)} />{/if}
          <Cell icon="shield" label="Acts" value={acts.find(({ value }) => value === one.how)?.label} />
        {:else}
          <Cell icon="play" label="On" disabled={!!missing}><Switch bind:on={one.on} /></Cell>
          <Picker icon="shield" label="Acts" bind:value={one.how} options={acts} />
          {#if !who && automations.as === 'owner'}<Cell icon="key" label="Only the owner changes it"><Switch bind:on={one.locked} /></Cell>{/if}
        {/if}
        {#if !one.ready}<Cell icon="uppercase" label="Name"><Field bind:value={one.name} required /></Cell>{/if}
      </Cells>
      {#if one.about !== 'tasks' && !still && !who}<Cells title="Leave out">
        <Picker icon="friends" label="People" empty="Nobody" options={everyone} bind:value={one.skips.people} />
        <Picker icon="film" label="Titles" empty="None" options={titles} bind:value={one.skips.titles} />
      </Cells>{/if}
      {#if shares}<Watching step={shares} {automations} />{/if}
    </Stack>
    <Stack>
      {#if few.length}<Cells title="Timing and limits">{#each few as { step, option, label } (`${step.id} ${option.id}`)}<OptionLine {step} {option} {label} {still} {may} />{/each}</Cells>{/if}
      <Cells>
        {#if one.about === 'tasks'}<Cell icon="refresh" label="Run now" onclick={() => automations.now(one)} />{/if}
        {#if !still}<Cell icon="copy" label="Make a copy" onclick={() => onopen(automations.copy(one))} />{/if}
        {#if still && !one.by}<!-- Nothing to put back or take away. -->{:else if one.ready}<Cell icon="retry" label="Back to the default" onclick={() => change(() => automations.reset(one))} />
        {:else}<Cell icon="trash" label="Delete" danger onclick={() => { onback(); automations.drop(one.id); }} />{/if}
      </Cells>
    </Stack>
    <Cells title="What it did" message={did.length ? undefined : 'Nothing yet.'}>
      {#each did as run (run.id)}<Cell icon="history" label={run.title} line={run.line} value={run.when} opens onclick={() => { looked = run.id; view = 'canvas'; }} />{/each}
    </Cells>
  </Stack>
{/snippet}

{#snippet canvas()}
  {#if one.steps.length}{@render flow(false)}
  {:else}<Empty icon="sparkle" title="What starts it?"><Button tinted icon="plus" label="Choose" pressed={!!panel} onclick={() => look(START)} /></Empty>{/if}
{/snippet}

<Page aside={!!panel && hub.open}>
  <Section title={one.name} list="whole" shown={view} end={choose}>
    {#snippet children(shown)}{#if shown === 'canvas'}{@render canvas()}{:else}{@render list()}{/if}{/snippet}
  </Section>
</Page>
