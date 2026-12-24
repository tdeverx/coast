<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { title: 'Carry on' }, more: [{ title: 'instead', all: { Loading: { wait: true }, Empty: { none: true } } }] };
</script>
<script lang="ts">
  import { Card, Empty, Frame, Page, Section, Waiting } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const { wait, none, ...rest } = $derived(options);
</script>

{#snippet waiting()}<Waiting shape="wide" />{/snippet}
{#snippet empty()}<Empty sky="clear" title="Nothing here yet" line="What you start and don’t finish waits here." />{/snippet}
{#snippet content()}<Page><Section {...rest} instead={wait ? waiting : none ? empty : undefined}>{#each titles as title (title.id)}<Card shape="wide" art={title.wide} name={title.name} />{/each}</Section></Page>{/snippet}
<Frame {content} />
