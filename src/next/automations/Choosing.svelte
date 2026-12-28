<!-- Everything a step can be, by what it is about: one line for each subject, and what belongs to it under that. What Coast can do today comes first. -->
<script lang="ts">
  import { Cell, Cells } from 'coastal';
  import type { Block } from '#lib/automations/blocks.js';
  import { can } from '#lib/automations/hooked.js';
  import { bySubject, iconOf } from './words';
  let { label, from, onpick }: { label: string; from: Block[]; onpick: (id: string) => void } = $props();
  const some = $derived(bySubject(from));
  /** One at a time, so the rest stays in sight. */
  let open: string | undefined = $state();
</script>

{#snippet one(block: Block)}<Cell icon={iconOf(block)} label={block.label} value={can(block.id) ? undefined : 'Not yet'} onclick={() => onpick(block.id)} />{/snippet}

<Cells {label}>
  {#each some as subject (subject.id)}
    <Cell icon={iconOf(subject)} label={subject.label} value={`${subject.blocks.length}`} bind:open={() => open === subject.id, (on) => (open = on ? subject.id : undefined)}>
      {#snippet details()}{#each subject.blocks as block (block.id)}{@render one(block)}{/each}{/snippet}
    </Cell>
  {/each}
</Cells>
