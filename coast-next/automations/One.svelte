<!-- One automation: what is worth changing in a list, and all of it on a canvas. Both set the same things. -->
<script lang="ts">
  import { Button, Cell, Cells, Empty, Field, Flow, flat, Page, passed, Picker, screen, Section, Segmented, Stack, Swap, Switch, type FlowPlace } from '../../coastal';
  import { Studio } from '../../coastal/studio';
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
  let { hub, one, automations, who, drawn = false, onback, onopen }: { /** Its sidebar holds what the step on the canvas can be set to. */ hub: Hub; one: Automation; automations: Automations; /** The member it belongs to, when they are the one looking. */ who?: string; /** Begins on the canvas, for when its settings are somewhere else too. */ drawn?: boolean; onback: () => void; onopen: (id: string) => void } = $props();
  let view = $state(untrack(() => (!drawn && (plain(one.steps).length || (who && [...touches(one.steps)].some((scope) => !automations.may(who).has(scope)))) ? 'list' : 'canvas'))), looked: string | undefined = $state();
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
  /** All of it is in sight. */
  let whole = $state(true);
  // Both are for as long as this is the page, and the next one may be there before this has gone.
  $effect(() => { const mine = choose; hub.corner = mine; return () => { if (hub.corner === mine) { hub.corner = hub.below = undefined; hub.canvas = false; } }; });
  $effect(() => { if (hub.corner !== choose) return; hub.canvas = view === 'canvas' && !screen.narrow; hub.below = screen.phone && view === 'canvas' ? tools : undefined; });
  /** The way out, along with the search: first what is open over it, then this. */
  const onkeydown = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented && !hub.open && !(event.target instanceof HTMLInputElement)) onback(); };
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
  $effect(() => { if (panel) seen.set(panel.id, panel); });
  const of = (id: string) => (panel?.id === id ? panel : seen.get(id));
</script>

<svelte:window {onkeydown} />

{#snippet tools()}<Stack across="wrap">
    {#if !whole}<Button bare icon="fullscreen" label="Show all of it" onclick={() => { at = undefined; whole = true; }} />{/if}
    {#if !still}<Button bare icon="undo" label="Undo" disabled={!before.length} onclick={undo} />{/if}
    {#if run}<Button icon="close" label={`${run.title}, ${run.when}`} onclick={() => (looked = undefined)} />{/if}
  </Stack>{/snippet}
<!-- On a phone these stand under it, or it would move down with them. -->
{#snippet choose()}<Stack across="wrap">
  <Segmented label="How to look at it" options={[{ value: 'list', label: 'Settings', icon: screen.phone ? undefined : 'sliders' }, { value: 'canvas', label: 'Canvas', icon: screen.phone ? undefined : 'layers' }]} bind:value={() => view, (to) => { view = to; at = undefined; whole = true; }} />
  <Swap fit id={view} what={view === 'canvas' && !screen.phone}>{#snippet children(canvas)}{#if canvas}{@render tools()}{/if}{/snippet}</Swap>
</Stack>{/snippet}

{#snippet add(place: FlowPlace)}
  {#each groups as group (group)}{@const fit = find(one.steps, place.after) ? offered.filter((block) => block.as === group && !againstAt(block, one.steps, place)) : []}
    {#if fit.length}<Cells title={group}>{#each fit as block (block.id)}<Cell icon={block.icon} label={block.label} onclick={() => change(() => { at = put(one.steps, place, block.id, may).id; })} />{/each}</Cells>{/if}
  {/each}
{/snippet}
{#snippet options(id: string)}{@const page = of(id)}
  {#if page?.step}{@const step = page.step}<Options {step} trouble={wrong.get(step.id)} others={find(one.steps, step.id) ? others(step) : []} {still} {may} onswap={(to) => swap(step, to)} onremove={step.id === one.steps[0]?.id ? undefined : () => change(() => { take(one.steps, step.id); at = undefined; })} />
  {:else if page?.place}<Stack>{@render add(page.place)}</Stack>
  {:else}<Cells label="What starts it">{#each starts as block (block.id)}<Cell icon={block.icon} label={block.label} onclick={() => change(() => { const first = made(block.id, { may }); one.steps = [first]; at = first.id; })} />{/each}</Cells>{/if}
{/snippet}
{#snippet flow(within: boolean)}
  <Flow label={`${one.name}, step by step`} title={within ? undefined : one.name} bind:whole steps={one.steps} {lit} {within} full={!within} aside={hub.open} {at} onadd={still ? undefined : look} start={begin}>
    {#snippet children(step)}<Block {step} trouble={wrong.get(step.id)} open={at === step.id} onopen={() => look(step.id)} />{/snippet}
  </Flow>
{/snippet}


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
    <Cells title="What it did">
      {#each did as run (run.id)}<Cell icon="history" label={run.title} line={run.line} value={run.when} opens onclick={() => { looked = run.id; view = 'canvas'; }} />{:else}<Cell icon="history" label="Nothing yet" />{/each}
    </Cells>
  </Stack>
{/snippet}

{#snippet begin()}<Empty icon="sparkle" title="What starts it?"><Button tinted icon="plus" label="Choose" pressed={!!panel} onclick={() => look(START)} /></Empty>{/snippet}

{#snippet hero()}<Studio fill full id={panel?.id ?? one.id} title={panel?.title ?? one.name} open={!!panel && hub.open} onbeside={(to) => (hub.beside = to)} onclose={() => (at = undefined)} options={panel && options}>
  {#snippet children(small)}{#if small}{@render flow(true)}{:else}<Swap id={view} what={view}>{#snippet children(shown)}{#if shown === 'canvas'}{@render flow(false)}{:else}<Section title={one.name} list="whole" aside={hub.open && !!hub.along}>{@render list()}</Section>{/if}{/snippet}</Swap>{/if}{/snippet}
</Studio>{/snippet}
<Page {hero} />
