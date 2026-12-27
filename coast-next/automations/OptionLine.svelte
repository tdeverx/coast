<!-- One thing a block can be set to, the same line on the canvas and in the list of settings. -->
<script lang="ts">
  import { Cell, Field, Picker, Switch } from '../../coastal';
  import { all, open, says, type Scope, type Option, type Value } from './blocks';
  import type { Step } from './steps';
  let { step, option, label = option.label, first, still = false, may = all }: {
    step: Step; option: Option;
    label?: string;
    /** What it goes back to. */
    first?: Value;
    /** Only to look at. */
    still?: boolean;
    /** What someone may touch, which leaves out what reaches further. */
    may?: ReadonlySet<Scope>;
  } = $props();
  const { id, icon } = $derived(option), now = $derived(step.set[id]);
  const put = (value: Value) => { step.set[id] = value; };
  const onreset = $derived(first !== undefined && JSON.stringify(first) !== JSON.stringify(now) ? () => put(first) : undefined);
</script>

{#if still}
  <Cell {icon} {label} value={says(option, now)} />
{:else if option.kind === 'switch'}
  <Cell {icon} {label} {onreset}><Switch bind:on={() => now as boolean, put} /></Cell>
{:else if option.kind === 'choice'}
  <Picker {icon} {label} {onreset} options={open(option.options, may)} bind:value={() => now as string, put} />
{:else if option.kind === 'several'}
  <Picker {icon} {label} {onreset} options={option.options} empty={option.empty} all={option.all} bind:value={() => now as string[], put} />
{:else if option.kind === 'number'}
  <Cell {icon} {label} {onreset}><Field kind="number" required note={option.note} min={option.min} max={option.max} bind:value={() => now as string, put} /></Cell>
{:else}
  <Cell {icon} {label} {onreset}><Field kind={option.kind} note={option.kind === 'text' ? 'Optional' : undefined} bind:value={() => now as string, put} /></Cell>
{/if}
