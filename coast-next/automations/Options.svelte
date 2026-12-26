<!-- Everything one step can be set to, for in the sidebar beside the canvas: which block it is, its options, and taking it out. -->
<script lang="ts">
  import { Cell, Cells, Stack } from '../../coastal';
  import { blockOf, type Block, type Scope } from './blocks';
  import OptionLine from './OptionLine.svelte';
  import type { Step } from './steps';
  let { step, trouble, others, still = false, may, onswap, onremove }: {
    step: Step;
    /** Why it does not fit where it stands. */
    trouble?: string;
    /** What could stand here instead, itself included. */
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

{#snippet menu()}{#each others as other (other.id)}<Cell icon={other.icon} label={other.label} pressed={other.id === block.id} onclick={() => onswap(other.id)} />{/each}{/snippet}

<Stack>
  <Cells label="Step" state={trouble ? 'wrong' : undefined} message={trouble}>
    <Cell icon={block.icon} label={block.label} danger={block.final} menu={still || others.length < 2 ? undefined : menu} />
  </Cells>
  {#if block.options?.length}<Cells label="Options">{#each block.options as option (option.id)}<OptionLine {step} {option} {still} {may} />{/each}</Cells>{/if}
  {#if onremove && !still}<Cells label="Take it out"><Cell icon="minusCircle" label="Take this step out" danger onclick={onremove} /></Cells>{/if}
</Stack>
