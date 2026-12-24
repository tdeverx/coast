<!-- One step on the canvas: what it is, and under it everything it can be set to. A press on its name changes, copies or removes it. -->
<script lang="ts">
  import { Cell, Cells } from '../../coastal';
  import { blockOf, type Block, type Scope } from './blocks';
  import OptionLine from './OptionLine.svelte';
  import type { Step } from './steps';
  let { step, trouble, others, still = false, may, onswap, onremove }: {
    step: Step;
    /** Why it does not fit where it stands. */
    trouble?: string;
    /** What could stand here instead. */
    others: Block[];
    /** Only to look at. */
    still?: boolean;
    may?: ReadonlySet<Scope>;
    onswap: (block: string) => void;
    /** Left out for what starts it, which can only be another one. */
    onremove?: () => void;
  } = $props();
  const block = $derived(blockOf(step.block));
</script>

{#snippet swaps()}{#each others as other (other.id)}<Cell icon={other.icon} label={other.label} pressed={other.id === block.id} onclick={() => onswap(other.id)} />{/each}{/snippet}
{#snippet menu()}
  {#if others.length > 1}<Cell icon="retry" label="Change it" menu={swaps} />{/if}
  {#if onremove}<Cell icon="trash" label="Remove" danger onclick={onremove} />{/if}
{/snippet}

<Cells label={`${block.as}: ${block.label}`} state={trouble ? 'wrong' : undefined} message={trouble}>
  <Cell icon={block.icon} label={block.label} line={block.as} danger={block.final} menu={still ? undefined : menu} />
  {#each block.options ?? [] as option (option.id)}<OptionLine {step} {option} {still} {may} />{/each}
</Cells>
