<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { as: 'sheet', open: true } };
</script>
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Card, Dock, Frame, Hero, Opens, Section } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import { ferry, titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  let there = $state(untrack(() => options.open));
  $effect(() => { if (options.open) there = true; });
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet stage()}
  <Opens {...options} label={ferry.name} id={ferry.id} what={ferry} art={ferry.wide} onclose={() => change('open', false)} ongone={() => (there = false)}>
    {#snippet children(film: typeof ferry, here: boolean)}
      <Hero titles={[{ id: film.id, name: film.name, art: film.wide }]} covered={!here} />
      <Section title="More like this">{#each titles as title (title.id)}<Card art={title.tall} name={title.name} />{/each}</Section>
    {/snippet}
  </Opens>
{/snippet}
{#snippet bar()}<Dock at="top">{#snippet end()}<Button label={options.open ? 'Close' : 'Open'} onclick={() => change('open', !options.open)} />{/snippet}</Dock>{/snippet}
<Frame {content} stage={there ? stage : undefined} {bar} />
