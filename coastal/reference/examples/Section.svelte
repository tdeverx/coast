<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { title: 'Carry on', shown: 'First' } };
</script>
<script lang="ts">
  import { Frame, Card, Page, Section, Segmented } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const rows = ['First', 'Second'];
  let picked = $state(rows[0]!);
</script>

{#snippet choose()}<Segmented label="Which row" options={rows.map((row) => ({ value: row, label: row }))} bind:value={picked} />{/snippet}
{#snippet content()}<Page><Section {...options} shown={options.shown ? picked : ''} end={options.shown ? choose : undefined}>{#snippet children(which)}{#each which === 'Second' ? titles.toReversed() : titles as title (title.id)}<Card shape="wide" art={title.wide} name={title.name} />{/each}{/snippet}</Section></Page>{/snippet}
<Frame {content} />
