<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, more: [{ title: 'way', all: { Over: { way: 'over' }, Apart: { way: 'apart' }, Row: { way: 'row' } } }] };
</script>
<script lang="ts">
  import { Card, Frame, Grows, Page, Section } from '../../index';
  import { titles, trailer } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let out = $state.raw<{ id: string; from: HTMLElement }>(), open = $state(false);
</script>

{#snippet content()}
  <Page><Section title="Stay on one">{#each titles as { id, name, tall } (id)}<Card {name} art={tall} out={out?.id === id} onrest={(from) => { if (!out) { out = { id, from }; open = true; } }} />{/each}</Section></Page>
  {#if out}
    {@const one = titles.find(({ id }) => id === out!.id)!}
    <Grows {...options} from={out.from} {open} art={one.tall} ongone={() => (out = undefined)}>
      {#snippet children(there)}<Card size="large" low={options.way === 'row'} shape="wide" name={one.name} art={one.wide} hushed={!there} trailer={{ ...trailer, play: there }} leads={{ icon: 'info', label: 'Learn more' }} onclick={() => {}} onpoint={(is) => { if (!is) open = false; }} />{/snippet}
    </Grows>
  {/if}
{/snippet}
<Frame {content} />
