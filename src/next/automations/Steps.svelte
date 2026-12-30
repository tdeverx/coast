<!-- One automation, step by step on a canvas. What a step can be set to comes in the sidebar, and so does the rest about it. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Empty, Flow, Page, passed, screen, Segmented, Stack, type FlowPlace } from 'coastal';
  import { Studio, type Lies } from 'coastal/studio';
  import { all, blockOf, groups } from '#lib/automations/blocks.js';
  import { find, made, put, take, troubles, type Step } from '#lib/automations/steps.js';
  import { useHub } from '../hub/hub.svelte';
  import Block from './Block.svelte';
  import Choosing from './Choosing.svelte';
  import type { Kept } from './kept.svelte';
  import Options from './Options.svelte';
  import { fits, fixed, goes, others, starts, was, type One } from './words';
  let { one, kept, onback }: { one: One; kept: Kept; /** Out of it. */ onback: () => void } = $props();
  /** Its sidebar holds what the step on the canvas can be set to. */
  const hub = useHub();
  const still = $derived(kept.still(one)), wrong = $derived(troubles(one.steps));

  // What it did changes by itself, like a task that was just started.
  const { id } = $derived(one);
  $effect(() => { const now = id, look = () => { if (!document.hidden) void kept.look(now); }; untrack(look); const timer = setInterval(look, 10_000); return () => clearInterval(timer); });
  const runs = $derived(kept.runs(one.id));
  const run = $derived(kept.looked?.one === one.id ? runs?.find(({ id }) => id === kept.looked!.run) : undefined), lit = $derived(run && passed(one.steps, run.ways));

  const change = <T,>(does: (steps: Step[]) => T): T => kept.change(one, does);
  const set = (step: Step, option: string, value: Step['set'][string]) => change((steps) => { const at = find(steps, step.id); if (at) at.list[at.at]!.set[option] = value; });
  const swap = (step: Step, to: string) => { if (to !== step.block) change((steps) => { const { list, at } = find(steps, step.id)!, next = made(to); list[at] = { ...next, id: step.id, ways: next.ways && list[at]!.ways }; }); };

  /** What the sidebar is about: a step, a place where one can come in, or what starts it. */
  const START = 'start';
  let at: string | FlowPlace | undefined = $state.raw();
  const look = (to: string | FlowPlace) => { at = JSON.stringify(to) === JSON.stringify(at) ? undefined : to; };
  /** The sort of step that is being looked for. */
  let sort = $state('Then');
  /** All of it is in sight. */
  let whole = $state(true);
  // Both are for as long as this is the page, and the next one may be there before this has gone.
  $effect(() => { const mine = choose; hub.corner = mine; return () => { if (hub.corner === mine) { hub.corner = hub.below = undefined; hub.canvas = false; } }; });
  $effect(() => { if (hub.corner !== choose) return; hub.canvas = !screen.narrow && kept.ground.on !== 'pattern'; hub.below = screen.phone ? tools : undefined; });
  /** The way out, along with the menu: first what is open over it, then this. */
  const onkeydown = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented && !hub.open && !(event.target instanceof Element && event.target.closest('input, textarea, [role=menu], [role=dialog]'))) onback(); };
  type Panel = { id: string; title: string; step?: Step; place?: FlowPlace };
  const panel = $derived.by((): Panel | undefined => {
    if (at === undefined) return;
    if (at === START) return one.steps.length ? undefined : { id: START, title: 'What starts it' };
    if (typeof at === 'object') return find(one.steps, at.after) && { id: `after ${at.after} ${at.way ?? ''}`, title: 'Add a step', place: at };
    const step = find(one.steps, at), now = step?.list[step.at];
    return now && { id: now.id, title: blockOf(now.block).as, step: now };
  });
  /** What was taken out is still in the sidebar until that has closed. */
  const seen = new Map<string, Panel>();
  $effect.pre(() => { if (panel) seen.set(panel.id, panel); });
  const of = (id: string) => (panel?.id === id ? panel : seen.get(id));

  /** The rest about it, in the sidebar. */
  const mine = $derived(`automations/${one.id}`), beside = $derived(hub.open && hub.place === 'backstage' && hub.at.at(-1) === mine);
  const settings = () => { if (beside) return hub.close(); at = undefined; hub.see(mine); };
</script>

<svelte:window {onkeydown} />

{#snippet tools()}<Stack across="wrap">
  {#if !whole}<Button bare icon="fullscreen" label="Show all of it" onclick={() => { at = undefined; whole = true; }} />{/if}
  {#if !still}<Button bare icon="undo" label="Undo" disabled={!kept.undoes(one)} onclick={() => { kept.looked = undefined; kept.undo(one); }} />{/if}
  {#if run}<Button icon="close" label={`${run.title}, ${was(run.when)}`} onclick={() => (kept.looked = undefined)} />{/if}
</Stack>{/snippet}
<!-- On a phone these stand under it, or it would move down with them. -->
{#snippet choose()}<Stack across="wrap">
  <Button icon="left" label="Back" onclick={onback} />
  <Button icon="settings" label="Settings" pressed={beside} onclick={settings} />
  {#if !screen.phone}{@render tools()}{/if}
</Stack>{/snippet}

{#snippet begin()}<Empty icon="sparkle" title="What starts it?"><Button tinted icon="plus" label="Choose" pressed={!!panel} onclick={() => look(START)} /></Empty>{/snippet}
{#snippet flow(within: boolean, moves: (lies: Lies) => void)}
  <Flow label={`${one.name}, step by step`} title={within ? undefined : one.name} bind:whole steps={one.steps} {lit} {within} full={!within} aside={hub.open} {at} dots={kept.ground.on === 'dots'} onmove={moves} onadd={still ? undefined : look} start={begin}>
    {#snippet children(step)}<Block {step} trouble={wrong.get(step.id)} open={at === step.id} onopen={() => look(step.id)} />{/snippet}
  </Flow>
{/snippet}

{#snippet add(place: FlowPlace)}{@const fit = fits(one, place, all)}{@const kinds = groups.filter((group) => fit.some(({ as }) => as === group))}
  {#if kinds.length}{@const kind = kinds.find((one) => one === sort) ?? kinds.at(-1)!}
    {#if kinds.length > 1}<Segmented label="What sort of step" options={kinds.map((value) => ({ value, label: value }))} bind:value={() => kind, (to) => (sort = to)} />{/if}
    <Choosing label={kind} from={fit.filter(({ as }) => as === kind)} onpick={(id) => { at = change((steps) => put(steps, place, id)).id; }} />
  {:else}<Cells label="Nothing fits"><Cell icon="info" label="Nothing can come in here" /></Cells>{/if}
{/snippet}

{#snippet options(id: string)}{@const page = of(id)}
  {#if page?.step}{@const step = page.step}<Options {step} trouble={wrong.get(step.id)} others={others(one, step, all)} {still} fixed={(option) => fixed(one, step, option)} onset={(option, value) => set(step, option, value)} onswap={(to) => swap(step, to)} onremove={goes(one, step) ? () => { at = undefined; change((steps) => take(steps, step.id)); } : undefined} />
  {:else if page?.place}<Stack>{@render add(page.place)}</Stack>
  {:else}<Choosing label="What starts it" from={starts(all)} onpick={(id) => { at = change((steps) => { const first = made(id); steps.splice(0, steps.length, first); return first; }).id; }} />{/if}
{/snippet}

{#snippet hero()}<Studio fill full ground={kept.ground} id={panel?.id ?? one.id} title={panel?.title ?? one.name} open={!!panel && hub.open} onbeside={(to) => (hub.beside = to)} onclose={() => (at = undefined)} options={panel && options}>
  {#snippet children(small, moves)}{@render flow(!!small, moves)}{/snippet}
</Studio>{/snippet}
<Page {hero} />
