<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { title: 'Carry on', shown: 'First' }, more: [{ title: 'instead', all: { Loading: { wait: true }, Empty: { none: true } } }] };
</script>
<script lang="ts">
  import { Card, Empty, Frame, Page, Section, Segmented, Waiting } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const { wait, none, ...rest } = $derived(options);
  const rows = ['First', 'Second'];
  let picked = $state(rows[0]!);
</script>

{#snippet waiting()}<Waiting shape="wide" />{/snippet}
{#snippet empty()}<Empty sky="clear" title="Nothing here yet" line="What you start and don’t finish waits here." />{/snippet}
{#snippet choose()}<Segmented label="Which row" options={rows.map((row) => ({ value: row, label: row }))} bind:value={picked} />{/snippet}
{#snippet content()}<Page><Section {...rest} shown={rest.shown ? picked : ''} end={rest.shown ? choose : undefined} instead={wait ? waiting : none ? empty : undefined}>{#snippet children(which)}{#each which === 'Second' ? titles.toReversed() : titles as title (title.id)}<Card shape="wide" art={title.wide} name={title.name} />{/each}{/snippet}</Section></Page>{/snippet}
<Frame {content} />
