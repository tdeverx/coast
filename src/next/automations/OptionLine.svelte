<!-- One thing a block can be set to, the same line on the canvas and in the list of settings. -->
<script lang="ts">
  import { Cell, Field, Picker, Switch } from 'coastal';
  import { all, says, type Option, type Value } from '#lib/automations/blocks.js';
  import type { Step } from '#lib/automations/steps.js';
  import Zone from '../Zone.svelte';
  import { choicesOf, iconOf, takes } from './words';
  let { step, option, label = option.label, still = false, onset }: {
    step: Step; option: Option;
    label?: string;
    /** Only to look at. */
    still?: boolean;
    onset: (value: Value) => void;
  } = $props();
  const icon = $derived(iconOf(option)), now = $derived(step.set[option.id]!);
  /** What does not fit yet stays in the field, which says why. */
  const typed = (text: string) => { if (text !== now && takes(option, text)) onset(text); };
</script>

{#if still}
  <Cell {icon} {label} value={says(option, now)} />
{:else if option.kind === 'switch'}
  <Cell {icon} {label}><Switch bind:on={() => now as boolean, onset} /></Cell>
{:else if option.kind === 'choice'}
  <Picker {icon} {label} options={choicesOf(option, now, all)} bind:value={() => now as string, (to) => onset(to as string)} />
{:else if option.kind === 'several'}
  <Picker {icon} {label} options={option.options} empty={option.empty} all={option.all} bind:value={() => now as string[], (to) => onset(to as string[])} />
{:else if option.kind === 'zone'}
  <Zone {label} value={now as string} onchange={onset} />
{:else if option.kind === 'number'}
  <Cell {icon} {label}><Field kind="number" required note={option.note} min={option.min} max={option.max} value={now as string} ondone={typed} /></Cell>
{:else}
  <Cell {icon} {label}><Field kind={option.kind} required={option.kind === 'time'} placeholder={option.kind === 'text' ? 'Optional' : undefined} length={option.kind === 'text' ? 200 : undefined} value={now as string} ondone={typed} /></Cell>
{/if}
