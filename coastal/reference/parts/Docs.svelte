<!-- The docs of the kit, as they are written in its own files. -->
<script lang="ts">
  import { Stack, Text } from '../../index';
  import type { Block } from '../markdown';
  import Code from './Code.svelte';
  let { blocks }: { blocks: Block[] } = $props();
</script>

<Stack>
  {#each blocks as block, i (i)}
    {#if block.kind === 'words'}<Text long as="p" role="read">{block.text}</Text>
    {:else if block.kind === 'heading'}<Text as="h3" role="title">{block.text}</Text>
    {:else if block.kind === 'code'}<Code text={block.text} />
    {:else if block.kind === 'list'}<Stack gap="nest">{#each block.items as item (item)}<Text long as="p" role="read">{item}</Text>{/each}</Stack>
    {:else if block.kind === 'table'}
      <Stack across="columns">
        {#each block.rows as [first, ...rest], row (row)}<Stack gap="tight"><Text>{first}</Text>{#each rest as cell, i (i)}{#if cell}<Text long as="p" role="small" quiet>{block.head.length > 2 && block.head[i + 1] ? `${block.head[i + 1]}: ${cell}` : cell}</Text>{/if}{/each}</Stack>{/each}
      </Stack>
    {/if}
  {/each}
</Stack>
