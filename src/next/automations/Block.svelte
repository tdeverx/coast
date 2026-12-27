<!-- One step on the canvas: what it is and what it is set to, in a line each. A press opens what it can be set to. -->
<script lang="ts">
  import { Cell, Cells } from 'coastal';
  import { blockOf } from '#lib/automations/blocks.js';
  import { short, type Step } from '#lib/automations/steps.js';
  import { iconOf } from './words';
  let { step, trouble, open = false, onopen }: {
    step: Step;
    /** Why it does not fit where it stands. */
    trouble?: string;
    /** Its options are open now. */
    open?: boolean;
    onopen: () => void;
  } = $props();
  const block = $derived(blockOf(step.block));
</script>

<Cells label={`${block.as}: ${block.label}`} state={trouble ? 'wrong' : undefined} message={trouble}>
  <Cell icon={iconOf(block)} label={block.label} line={short(step) || undefined} value={block.as} danger={block.final} opens {open} onclick={onopen} />
</Cells>
