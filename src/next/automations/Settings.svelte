<!-- One automation in the sidebar: whether it runs, when, what it leaves out and what it did. Its steps are on the canvas, and both set the same things. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Cell, Cells, Field, Picker, Stack, Switch } from 'coastal';
  import { Background } from 'coastal/studio';
  import type { How } from '#lib/automations/ready.js';
  import { find, flat, type Step } from '#lib/automations/steps.js';
  import { asker } from '../ask.svelte';
  import { startsOn, type Kept } from './kept.svelte';
  import LeaveOut from './LeaveOut.svelte';
  import OptionLine from './OptionLine.svelte';
  import Watching from './Watching.svelte';
  import { acts, byEvent, few, fixed, isTask, said, stateOf, was, type One } from './words';
  let { one, kept, there, oncanvas, onopen, ongone }: {
    one: One; kept: Kept;
    /** Its canvas is the page beside this. */
    there: boolean;
    oncanvas: (id: string) => void;
    /** To another one, like a copy. */
    onopen: (id: string) => void;
    /** It is about to be deleted. */
    ongone: () => void;
  } = $props();
  const task = $derived(isTask(one)), still = $derived(kept.still(one)), lines = $derived(few(one)), shares = $derived(flat(one.steps).find(({ block }) => block === 'share'));
  const quiet = $derived(one.steps.some(({ block }) => block === 'until-quiet'));
  // What it did changes by itself, like a task that was just started.
  const { id } = $derived(one);
  $effect(() => { const now = id, look = () => { if (!document.hidden) void kept.look(now); }; untrack(look); const timer = setInterval(look, 10_000); return () => clearInterval(timer); });
  const runs = $derived(kept.runs(one.id));
  let every = $state(false);
  const lit = $derived(there && kept.looked?.one === one.id ? kept.looked.run : undefined);
  const show = (run: string) => { kept.looked = lit === run ? undefined : { one: one.id, run }; if (!there) oncanvas(one.id); };
  const set = (step: Step, option: string, value: Step['set'][string]) => kept.change(one, (steps) => { const at = find(steps, step.id); if (at) at.list[at.at]!.set[option] = value; });
  const drop = () => { asker.now = { title: `Delete ${one.name}?`, message: 'What it did goes too. This can’t be undone.', yes: 'Delete', danger: true, run: () => { ongone(); void kept.drop(one); } }; };
  const copy = async () => { const id = await kept.copy(one); if (id) onopen(id); };
</script>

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
  {#if !there}<Cells label="Its steps"><Cell icon="layers" label="On the canvas" line={still ? 'Every step' : 'Every step, and what comes after it'} opens onclick={() => oncanvas(one.id)} /></Cells>{/if}
  {#if lines.length}<Cells title="Timing and limits">{#each lines as { step, option, label } (`${step.id} ${option.id}`)}<OptionLine {step} {option} {label} still={still || fixed(one, step, option)} onset={(value) => set(step, option.id, value)} />{/each}</Cells>{/if}
  {#if !task && !still}<LeaveOut skips={one.skips} standing={kept.view.standing} onset={(skips) => kept.set(one, { skips })} />{/if}
  {#if shares}<Watching step={shares} />{/if}
  <Cells title="What it did">
    {#each every ? runs ?? [] : runs?.slice(0, 8) ?? [] as run (run.id)}
      <Cell icon="history" tone={run.state === 'failed' ? 'danger' : undefined} label={run.title || one.name} line={run.line || undefined} long value={was(run.when)} opens={!task && !there} pressed={!task && there ? lit === run.id : undefined} onclick={task ? undefined : () => show(run.id)} />
    {:else}<Cell icon="history" label={runs ? 'Nothing yet' : 'Looking'} busy={!runs} />{/each}
    {#if !every && (runs?.length ?? 0) > 8}<Cell icon="down" label="Show more" onclick={() => (every = true)} />{/if}
  </Cells>
  <!-- An automation has no picture of its own. -->
  {#if there}<Cells title="Canvas"><Background bind:ground={kept.ground} start={startsOn} arts={[]} /></Cells>{/if}
  <Cells label="More">
    {#if task && !still}<Cell icon="refresh" label="Run now" disabled={one.missing} onclick={() => void kept.now(one)} />{/if}
    {#if !byEvent(one)}<Cell icon="copy" label="Make a copy" onclick={() => void copy()} />{/if}
    {#if still || byEvent(one) || (task && !one.needed && !quiet)}<!-- Nothing to put back or take away. -->
    {:else if one.ready}<Cell icon="retry" label={task && !one.needed ? 'Don’t wait until it’s quiet' : 'Back to the default'} onclick={() => void kept.reset(one)} />
    {:else}<Cell icon="trash" label="Delete" danger onclick={drop} />{/if}
  </Cells>
</Stack>
