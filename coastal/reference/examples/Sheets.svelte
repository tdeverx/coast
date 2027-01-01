<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { label: 'Episodes', count: 4, at: 1, open: false }, range: { at: [0, 3, 1], count: [1, 4, 1] } };
</script>
<script lang="ts">
  import { Button, Card, Frame, Hero, Page, Section, Sheets, Strip, screen } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  let row = $state<Section>(), there = $state(false);
  $effect(() => { if (options.open) there = true; });
  const of = (at: number) => titles[at % titles.length]!;
</script>

{#snippet content()}<Page><Section title="Episodes" bind:this={row}>
  {#each { length: options.count }, i (i)}<Strip name={of(i).name} short={`${i + 1}`} art={of(i).wide} open={i === options.at}>{#snippet children(picture)}<Card shape="wide" slim={i !== options.at} {picture} name={of(i).name} onclick={() => { change('at', i); change('open', true); }} />{/snippet}</Strip>{/each}
</Section></Page>{/snippet}
{#snippet stage()}
  <Sheets {...options} bind:at={() => options.at, (at) => change('at', at)} from={() => row?.stands(options.at)?.querySelector('[data-strip]') ?? undefined} onclose={() => change('open', false)} ongone={() => { there = false; }}>
    {#snippet children(at, front)}
      {#snippet hero()}<Hero covered={!front} titles={[{ id: of(at).id, name: of(at).name, art: of(at).wide, path: `Episode ${at + 1}`, sealed: !front }]}>{#snippet actions()}<Button material="clear" icon="play" label="Play" />{/snippet}</Hero>{/snippet}
      <Page {hero}><Section title="More like this">{#each titles as title (title.id)}<Card art={title.tall} name={title.name} shape={screen.phone ? 'wide' : 'poster'} />{/each}</Section></Page>
    {/snippet}
  </Sheets>
{/snippet}
<Frame {content} stage={there ? stage : undefined} />
