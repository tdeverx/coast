<!-- 3: a page in the side, like everything else that opens there. The queue is the line-up of the party planner. -->
<script lang="ts">
  import { Button, Cell, Cells, Lineup, Segmented, Side, Stack, Swap, Text } from '../../coastal';
  import Body from './Body.svelte';
  import type { Demo, Page } from './demo.svelte';
  import More from './More.svelte';
  let { demo, open, page = $bindable(), onclose }: { demo: Demo; open: boolean; page: Page; onclose: () => void } = $props();
  const options = [{ value: 'queue', label: 'Queue', icon: 'list' as const }, { value: 'subtitles', label: 'Subtitles', icon: 'subtitles' as const }, { value: 'sound', label: 'Sound', icon: 'volume' as const }, { value: 'quality', label: 'Quality', icon: 'hd' as const }];
  const names: Record<Page, string> = { queue: 'Queue', subtitles: 'Subtitles', sound: 'Sound', quality: 'Quality' };
</script>

{#snippet more()}<More {demo} />{/snippet}
<Side label="What plays" {open} {onclose}>
  <Stack>
    {#if !demo.song}<Segmented label="What to change" bare {options} bind:value={() => page, (to) => (page = to as Page)} />{/if}
    <Swap id={demo.song ? 'queue' : page} what={demo.song ? 'queue' as Page : page}>{#snippet children(page)}<Stack>
      <Text as="h2" role="title">{names[page]}</Text>
      {#if page === 'queue'}
        <Text quiet>{demo.says}</Text>
        <Cells><Cell art={demo.now.art} label={demo.now.name} line="Playing" /></Cells>
        {#if demo.next.length}<Lineup all={demo.next.map(({ id, name, minutes, art }, i) => ({ id, name, minutes, art, head: demo.starts[i]! }))} onmove={demo.may ? demo.move : undefined} onout={demo.may ? demo.out : undefined} />{/if}
        {#if demo.may}<Button icon="plus" label="Add" menu={more} />{/if}
      {:else}<Cells><Body {demo} {page} /></Cells>{/if}
    </Stack>{/snippet}</Swap>
  </Stack>
</Side>
