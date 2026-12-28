<!-- One automation: what is worth changing in a list, and all of it on a canvas. Both set the same things. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Empty, Field, Flow, Page, passed, Picker, screen, Section, Segmented, Stack, Swap, Switch, type FlowPlace } from 'coastal';
  import { Studio } from 'coastal/studio';
  import { all, blockOf, groups } from '#lib/automations/blocks.js';
  import { hooked } from '#lib/automations/hooked.js';
  import type { How } from '#lib/automations/ready.js';
  import { find, flat, made, put, take, troubles, type Step } from '#lib/automations/steps.js';
  import { asker } from '../ask.svelte';
  import { useHub } from '../hub/hub.svelte';
  import Block from './Block.svelte';
  import type { Kept } from './kept.svelte';
  import LeaveOut from './LeaveOut.svelte';
  import OptionLine from './OptionLine.svelte';
  import Options from './Options.svelte';
  import Watching from './Watching.svelte';
  import { acts, changed, few, fits, fixed, goes, iconOf, isTask, others, said, starts, stateOf, was, type One } from './words';
  let { one, kept, onopen, onback }: { one: One; kept: Kept; onopen: (id?: string) => void; onback: () => void } = $props();
  /** Its sidebar holds what the step on the canvas can be set to. */
  const hub = useHub();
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

  /** What the sidebar is about: a step, a place where one can come in, or what starts it. */
  const START = 'start';
  let at: string | FlowPlace | undefined = $state.raw();
  const look = (to: string | FlowPlace) => { at = JSON.stringify(to) === JSON.stringify(at) ? undefined : to; };
  /** All of it is in sight. */
  let whole = $state(true);
  // Both are for as long as this is the page, and the next one may be there before this has gone.
  $effect(() => { const mine = choose; hub.corner = mine; return () => { if (hub.corner === mine) { hub.corner = hub.below = undefined; hub.canvas = false; } }; });
  $effect(() => { if (hub.corner !== choose) return; hub.canvas = view === 'canvas' && !screen.narrow; hub.below = screen.phone && view === 'canvas' ? tools : undefined; });
  /** The way out, along with the menu: first what is open over it, then this. */
  const onkeydown = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented && !hub.open && !(event.target instanceof Element && event.target.closest('input, textarea, [role=menu], [role=dialog]'))) onback(); };
  type Panel = { id: string; title: string; step?: Step; place?: FlowPlace };
  const panel = $derived.by((): Panel | undefined => {
    if (view !== 'canvas' || at === undefined) return;
    if (at === START) return one.steps.length ? undefined : { id: START, title: 'What starts it' };
    if (typeof at === 'object') return find(one.steps, at.after) && { id: `after ${at.after} ${at.way ?? ''}`, title: 'Add a step', place: at };
    const step = find(one.steps, at), now = step?.list[step.at];
    return now && { id: now.id, title: blockOf(now.block).as, step: now };
  });
  /** What was taken out is still in the sidebar until that has closed. */
  const seen = new Map<string, Panel>();
  $effect.pre(() => { if (panel) seen.set(panel.id, panel); });
  const of = (id: string) => (panel?.id === id ? panel : seen.get(id));

  const drop = () => { asker.now = { title: `Delete ${one.name}?`, message: 'What it did goes too. This can’t be undone.', yes: 'Delete', danger: true, run: () => { onback(); void kept.drop(one); } }; };
  const quiet = $derived(one.steps.some(({ block }) => block === 'until-quiet'));
</script>

<svelte:window {onkeydown} />

{#snippet tools()}<Stack across="wrap">
  {#if !whole}<Button bare icon="fullscreen" label="Show all of it" onclick={() => { at = undefined; whole = true; }} />{/if}
  {#if !still}<Button bare icon="undo" label="Undo" disabled={!before.length} onclick={undo} />{/if}
  {#if run}<Button icon="close" label={`${run.title}, ${was(run.when)}`} onclick={() => (looked = undefined)} />{/if}
</Stack>{/snippet}
<!-- On a phone these stand under it, or it would move down with them. -->
{#snippet choose()}<Stack across="wrap">
  <Segmented label="How to look at it" options={[{ value: 'list', label: 'Settings', icon: screen.phone ? undefined : 'sliders' }, { value: 'canvas', label: 'Canvas', icon: screen.phone ? undefined : 'layers' }]} bind:value={() => view, (to) => { view = to; at = undefined; whole = true; }} />
  <Swap fit id={view} what={view === 'canvas' && !screen.phone}>{#snippet children(canvas)}{#if canvas}{@render tools()}{/if}{/snippet}</Swap>
</Stack>{/snippet}

{#snippet begin()}<Empty icon="sparkle" title="What starts it?"><Button tinted icon="plus" label="Choose" pressed={!!panel} onclick={() => look(START)} /></Empty>{/snippet}
{#snippet flow(within: boolean)}
  <Flow label={`${one.name}, step by step`} title={within ? undefined : one.name} bind:whole steps={one.steps} {lit} {within} full={!within} aside={hub.open} {at} onadd={still ? undefined : look} start={begin}>
    {#snippet children(step)}<Block {step} trouble={wrong.get(step.id)} open={at === step.id} onopen={() => look(step.id)} />{/snippet}
  </Flow>
{/snippet}

{#snippet list()}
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
      {#if !every && (runs?.length ?? 0) > 8}<Cell icon="down" label="Show more" onclick={() => (every = true)} />{/if}
    </Cells>
  </Stack>
{/snippet}

{#snippet add(place: FlowPlace)}{@const fit = fits(one, place, all)}
  {#each groups as group (group)}{@const some = fit.filter(({ as }) => as === group)}
    {#if some.length}<Cells title={group}>{#each some as block (block.id)}<Cell icon={iconOf(block)} label={block.label} line={hooked.has(block.id) ? undefined : 'Coast can’t do this yet'} onclick={() => { at = change((steps) => put(steps, place, block.id)).id; }} />{/each}</Cells>{/if}
  {/each}
  {#if !fit.length}<Cells label="Nothing fits"><Cell icon="info" label="Nothing can come in here" /></Cells>{/if}
{/snippet}

{#snippet options(id: string)}{@const page = of(id)}
  {#if page?.step}{@const step = page.step}<Options {step} trouble={wrong.get(step.id)} others={others(one, step, all)} {still} fixed={(option) => fixed(one, step, option)} onset={(option, value) => set(step, option, value)} onswap={(to) => swap(step, to)} onremove={goes(one, step) ? () => { at = undefined; change((steps) => take(steps, step.id)); } : undefined} />
  {:else if page?.place}<Stack>{@render add(page.place)}</Stack>
  {:else}<Cells label="What starts it">{#each starts(all) as block (block.id)}<Cell icon={iconOf(block)} label={block.label} line={hooked.has(block.id) ? undefined : 'Coast can’t do this yet'} onclick={() => { at = change((steps) => { const first = made(block.id); steps.splice(0, steps.length, first); return first; }).id; }} />{/each}</Cells>{/if}
{/snippet}

{#snippet hero()}<Studio fill full id={panel?.id ?? one.id} title={panel?.title ?? one.name} open={!!panel && hub.open} onbeside={(to) => (hub.beside = to)} onclose={() => (at = undefined)} options={panel && options}>
  {#snippet children(small)}{#if small}{@render flow(true)}{:else}<Swap id={view} what={view}>{#snippet children(shown)}{#if shown === 'canvas'}{@render flow(false)}{:else}<Section title={one.name} list="whole">{@render list()}</Section>{/if}{/snippet}</Swap>{/if}{/snippet}
</Studio>{/snippet}
<Page {hero} />
