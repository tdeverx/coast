<!-- Everything one step can be set to, for in the sidebar beside the canvas: which block it is, its options, and taking it out. -->
<script lang="ts">
  import { Cell, Cells, Stack } from 'coastal';
  import { blockOf, type Block, type Option, type Value } from '#lib/automations/blocks.js';
  import { can } from '#lib/automations/hooked.js';
  import type { Step } from '#lib/automations/steps.js';
  import OptionLine from './OptionLine.svelte';
  import { bySubject, iconOf } from './words';
  let { step, trouble, others, still = false, fixed, onset, onswap, onremove }: {
    step: Step;
    /** Why it does not fit where it stands. */
    trouble?: string;
    /** What could stand here instead, itself included. */
    others: Block[];
    /** Only to look at. */
    still?: boolean;
    /** What of it stays as it is. */
    fixed: (option: Option) => boolean;
    onset: (option: string, value: Value) => void;
    onswap: (block: string) => void;
    /** Left out for what starts it, which can only be another one. */
    onremove?: () => void;
  } = $props();
  const block = $derived(blockOf(step.block));
</script>

{#snippet line(other: Block)}<Cell icon={iconOf(other)} label={other.label} value={can(other.id) ? undefined : 'Not yet'} pressed={other.id === block.id} onclick={() => onswap(other.id)} />{/snippet}
{#snippet menu()}{#each bySubject(others) as subject (subject.id)}
  <Cell icon={iconOf(subject)} label={subject.label} pressed={subject.id === block.of || undefined}>{#snippet menu()}{#each subject.blocks as other (other.id)}{@render line(other)}{/each}{/snippet}</Cell>
{/each}{/snippet}

<Stack>
  <Cells label="Step" state={trouble ? 'wrong' : undefined} message={trouble ?? (can(block.id) ? undefined : 'Coast can’t do this yet. It is kept for when it can.')}>
    <Cell icon={iconOf(block)} label={block.label} danger={block.final} menu={still || others.length < 2 ? undefined : menu} />
  </Cells>
  {#if block.options?.length}<Cells label="Options">{#each block.options as option (option.id)}<OptionLine {step} {option} still={still || fixed(option)} onset={(value) => onset(option.id, value)} />{/each}</Cells>{/if}
  {#if onremove && !still}<Cells label="Take it out"><Cell icon="minusCircle" label="Take this step out" danger onclick={onremove} /></Cells>{/if}
</Stack>
