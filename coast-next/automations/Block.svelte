<!-- One step on the canvas: what it is and what it is set to, in a line each. A press opens what it can be set to in the sidebar. -->
<script lang="ts">
  import { Cell, Cells } from '../../coastal';
  import { blockOf } from './blocks';
  import { short, type Step } from './steps';
  let { step, trouble, open = false, onopen }: {
    step: Step;
    /** Why it does not fit where it stands. */
    trouble?: string;
    /** Its options stand beside it now. */
    open?: boolean;
    onopen: () => void;
  } = $props();
  const block = $derived(blockOf(step.block));
</script>

<Cells label={`${block.as}: ${block.label}`} state={trouble ? 'wrong' : undefined} message={trouble}>
  <Cell icon={block.icon} label={block.label} line={short(step) || undefined} value={block.as} danger={block.final} opens {open} onclick={onopen} />
</Cells>
