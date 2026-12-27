<!-- One automation: what is worth changing in a list, and all of it on a canvas. Both set the same things. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Dialog, Empty, Field, Flow, passed, Picker, Section, Segmented, Stack, Swap, Switch, type FlowPlace } from 'coastal';
  import { all, blockOf, groups } from '#lib/automations/blocks.js';
  import { hooked } from '#lib/automations/hooked.js';
  import type { How } from '#lib/automations/ready.js';
  import { find, flat, made, put, take, troubles, type Step } from '#lib/automations/steps.js';
  import { asker } from '../ask.svelte';
  import Block from './Block.svelte';
  import type { Kept } from './kept.svelte';
  import LeaveOut from './LeaveOut.svelte';
  import OptionLine from './OptionLine.svelte';
  import Options from './Options.svelte';
  import Watching from './Watching.svelte';
  import { acts, changed, few, fits, fixed, goes, iconOf, isTask, others, said, starts, stateOf, was, type One } from './words';
  let { one, kept, onopen, onback }: { one: One; kept: Kept; onopen: (id?: string) => void; onback: () => void } = $props();
  const task = $derived(isTask(one)), still = $derived(kept.still(one)), lines = $derived(few(one)), wrong = $derived(troubles(one.steps)), shares = $derived(flat(one.steps).find(({ block }) => block === 'share'));

  let view = $state(untrack(() => (few(one).length ? 'list' : 'canvas')));
  // What it did changes by itself, like a task that was just started.
  const { id } = $derived(one);
  $effect(() => { const now = id, look = () => { if (!document.hidden) void kept.look(now); }; untrack(look); const timer = setInterval(look, 10_000); return () => clearInterval(timer); });
  const runs = $derived(kept.runs(one.id));
  let every = $state(false), looked: string | undefined = $state();
  const run = $derived(runs?.find(({ id }) => id === looked)), lit = $derived(run && passed(one.steps, run.ways));

  /** How it was before each change, to go back to. */
  let before = $state.raw<Step[][]>([]);
  const change = <T,>(does: (steps: Step[]) => T): T => {
    const { steps, came } = changed(one.steps, does);
    before = [...before, one.steps]; looked = undefined;
    kept.set(one, { steps });
    return came;
  };
  const undo = () => { kept.set(one, { steps: before.at(-1)! }); before = before.slice(0, -1); };
  const set = (step: Step, option: string, value: Step['set'][string]) => change((steps) => { const at = find(steps, step.id); if (at) at.list[at.at]!.set[option] = value; });
  const swap = (step: Step, to: string) => { if (to !== step.block) change((steps) => { const { list, at } = find(steps, step.id)!, next = made(to); list[at] = { ...next, id: step.id, ways: next.ways && list[at]!.ways }; }); };

  /** What the dialog is about: a step, a place where one can come in, or what starts it. */
  const START = 'start';
  let at: string | FlowPlace | undefined = $state.raw();
  const look = (to: string | FlowPlace) => { at = to; };
  /** All of it is in sight. */
  let whole = $state(true);
  type Panel = { id: string; title: string; step?: Step; place?: FlowPlace };
  const panel = $derived.by((): Panel | undefined => {
    if (view !== 'canvas' || at === undefined) return;
    if (at === START) return one.steps.length ? undefined : { id: START, title: 'What starts it' };
    if (typeof at === 'object') return find(one.steps, at.after) && { id: `after ${at.after} ${at.way ?? ''}`, title: 'Add a step', place: at };
    const step = find(one.steps, at), now = step?.list[step.at];
    return now && { id: now.id, title: blockOf(now.block).as, step: now };
  });
  /** What was taken out is still there until the dialog has closed. */
  let last: Panel | undefined = $state.raw();
  $effect.pre(() => { if (panel) last = panel; });

  const drop = () => { asker.now = { title: `Delete ${one.name}?`, message: 'What it did goes too. This can’t be undone.', yes: 'Delete', danger: true, run: () => { onback(); void kept.drop(one); } }; };
  const quiet = $derived(one.steps.some(({ block }) => block === 'until-quiet'));
</script>

{#snippet end()}<Stack across="wrap">
  <Segmented label="How to look at it" options={[{ value: 'list', label: 'Settings', icon: 'sliders' }, { value: 'canvas', label: 'Canvas', icon: 'layers' }]} bind:value={() => view, (to) => { view = to; at = undefined; whole = true; }} />
  {#if view === 'canvas'}
    {#if !still}<Button bare icon="undo" label="Undo" disabled={!before.length} onclick={undo} />{/if}
    {#if !whole}<Button bare icon="fullscreen" label="Show all of it" onclick={() => { at = undefined; whole = true; }} />{/if}
    {#if run}<Button icon="close" label={`${run.title}, ${was(run.when)}`} onclick={() => (looked = undefined)} />{/if}
  {/if}
</Stack>{/snippet}

{#snippet begin()}<Empty icon="sparkle" title="What starts it?"><Button tinted icon="plus" label="Choose" onclick={() => look(START)} /></Empty>{/snippet}

<Section title={one.name} list="whole" {end} shown={view}>{#snippet children(shown)}
  {#if shown === 'canvas'}
    <Flow label={`${one.name}, step by step`} bind:whole steps={one.steps} {lit} {at} onadd={still ? undefined : look} start={begin}>
      {#snippet children(step)}<Block {step} trouble={wrong.get(step.id)} open={at === step.id} onopen={() => look(step.id)} />{/snippet}
    </Flow>
  {:else}
    <Stack across="columns">
      <Stack>
        <Cells label={one.name} message={said(one, kept.view)}>
          {#if still || (one.needed && one.on)}<Cell icon="play" label="On" value={still ? stateOf(one, kept.view) : 'Always'} />
          {:else}<Cell icon="play" label="On" disabled={!one.on && (one.missing || !!one.lacks)}><Switch bind:on={() => one.on, (on) => kept.set(one, { on })} /></Cell>{/if}
          {#if task}<!-- It runs or it doesn’t. -->
          {:else if still}<Cell icon="shield" label="Acts" value={acts.find(({ value }) => value === one.how)?.label} />
          {:else}<Picker icon="shield" label="Acts" options={acts} bind:value={() => one.how, (how) => kept.set(one, { how: how as How })} />{/if}
          {#if kept.view.you.owner}<Cell icon="key" label="Only the owner changes it"><Switch bind:on={() => one.locked, (locked) => kept.set(one, { locked })} /></Cell>{/if}
          {#if !one.ready}{#if still}<Cell icon="uppercase" label="Name" value={one.name} />{:else}<Cell icon="uppercase" label="Name"><Field required length={60} value={one.name} ondone={(name) => { if (name.trim() && name.trim() !== one.name) kept.set(one, { name: name.trim() }); }} /></Cell>{/if}{/if}
        </Cells>
        {#if !task && !still}<LeaveOut skips={one.skips} standing={kept.view.standing} onset={(skips) => kept.set(one, { skips })} />{/if}
        {#if shares}<Watching step={shares} />{/if}
      </Stack>
      <Stack>
        {#if lines.length}<Cells title="Timing and limits">{#each lines as { step, option, label } (`${step.id} ${option.id}`)}<OptionLine {step} {option} {label} still={still || fixed(one, step, option)} onset={(value) => set(step, option.id, value)} />{/each}</Cells>{/if}
        <Cells label="More">
          {#if task && !still}<Cell icon="refresh" label="Run now" disabled={one.missing} onclick={() => void kept.now(one)} />{/if}
          <Cell icon="copy" label="Make a copy" onclick={() => void kept.copy(one).then(onopen)} />
          {#if still || (task && !one.needed && !quiet)}<!-- Nothing to put back or take away. -->
          {:else if one.ready}<Cell icon="retry" label={task && !one.needed ? 'Don’t wait until it’s quiet' : 'Back to the default'} onclick={() => { before = []; looked = undefined; void kept.reset(one); }} />
          {:else}<Cell icon="trash" label="Delete" danger onclick={drop} />{/if}
        </Cells>
      </Stack>
      <Cells title="What it did">
        {#each every ? runs ?? [] : runs?.slice(0, 8) ?? [] as run (run.id)}
          <Cell icon="history" tone={run.state === 'failed' ? 'danger' : undefined} label={run.title || one.name} line={run.line || undefined} long value={was(run.when)} opens={!task} onclick={task ? undefined : () => { looked = run.id; view = 'canvas'; }} />
        {:else}<Cell icon="history" label={runs ? 'Nothing yet' : 'Looking'} busy={!runs} />{/each}
        {#if !every && (runs?.length ?? 0) > 8}<Cell icon="down" label="More" onclick={() => (every = true)} />{/if}
      </Cells>
    </Stack>
  {/if}
{/snippet}</Section>

{#snippet add(place: FlowPlace)}{@const fit = fits(one, place, all)}
  {#each groups as group (group)}{@const some = fit.filter(({ as }) => as === group)}
    {#if some.length}<Cells material="fill" title={group}>{#each some as block (block.id)}<Cell icon={iconOf(block)} label={block.label} line={hooked.has(block.id) ? undefined : 'Coast can’t do this yet'} onclick={() => { at = change((steps) => put(steps, place, block.id)).id; }} />{/each}</Cells>{/if}
  {/each}
  {#if !fit.length}<Cells material="fill" label="Nothing fits"><Cell icon="info" label="Nothing can come in here" /></Cells>{/if}
{/snippet}

<Dialog bind:open={() => !!panel, (open) => { if (!open) at = undefined; }} title={(panel ?? last)?.title ?? ''} onclose={() => (last = undefined)}>
  <Swap id={(panel ?? last)?.id} what={panel ?? last}>{#snippet children(page)}
    {#if page.step}{@const step = page.step}<Options {step} trouble={wrong.get(step.id)} others={others(one, step, all)} {still} fixed={(option) => fixed(one, step, option)} onset={(option, value) => set(step, option, value)} onswap={(to) => swap(step, to)} onremove={goes(one, step) ? () => { at = undefined; change((steps) => take(steps, step.id)); } : undefined} />
    {:else if page.place}<Stack>{@render add(page.place)}</Stack>
    {:else}<Cells material="fill" label="What starts it">{#each starts(all) as block (block.id)}<Cell icon={iconOf(block)} label={block.label} line={hooked.has(block.id) ? undefined : 'Coast can’t do this yet'} onclick={() => { at = change((steps) => { const first = made(block.id); steps.splice(0, steps.length, first); return first; }).id; }} />{/each}</Cells>{/if}
  {/snippet}</Swap>
</Dialog>
