<!-- 1: every page is a row of cards, as the episodes are today. -->
<script lang="ts">
  import { Button, Card, Cell, Section, Words, type IconName } from '../../coastal';
  import { colours } from '../../src/next/settings/colours';
  import { behinds, languages, sizes, tracks, type Demo, type Page } from './demo.svelte';
  import More from './More.svelte';
  import { useOrder } from './order.svelte';
  let { demo, page }: { demo: Demo; page: Page } = $props();
  const order = useOrder((id, by) => demo.move(id, by), 'x');
  const said: Record<string, string> = { English: 'There’s no boat.', 'English, sounds too': '[Gulls] There’s no boat.', Norwegian: 'Det er ingen båt.', French: 'Il n’y a pas de bateau.' };
</script>

{#snippet more()}<More {demo} />{/snippet}
{#snippet add()}{#if demo.may}<Button bare material="none" icon="plus" label="Add" menu={more} />{/if}{/snippet}
{#snippet choices(title: string, icon: IconName, all: string[], now: string, pick: (to: string) => void)}
  <Section {title} at={Math.max(0, all.indexOf(now))}>{#each all as one (one)}<Card size="small" shape="wide" {icon} name={one} caption line={one === now ? 'Chosen' : undefined} onclick={() => pick(one)} />{/each}</Section>
{/snippet}

{#if page === 'queue'}
  <Section title={demo.host ? `Queue, ${demo.host} has the say` : 'Queue'} at={demo.on} end={add}>{#each demo.items as one (one.id)}{@const state = demo.state(one)}
    {#snippet menu()}<Cell icon="play" label="Play" onclick={() => demo.play(one.id)} />{#if state === 'next'}<Cell icon="minus" label="Take out" onclick={() => demo.out(one.id)} />{/if}{/snippet}
    <div class="one" class:held={order.held === one.id} {@attach state === 'next' && demo.may && order.item(one.id)}><Card size="small" shape={demo.song ? 'square' : 'wide'} art={one.art} name={one.name} caption line={state === 'now' ? 'Playing' : one.line} menu={demo.may ? menu : undefined} onclick={demo.may ? () => demo.play(one.id) : undefined} /></div>
  {/each}</Section>
{:else if page === 'subtitles'}
  <div class="both">
    <Section title="Subtitles" at={Math.max(0, languages.indexOf(demo.language))}>{#each languages as one (one)}
      {#snippet picture()}<span class="still"><img src={demo.now.art} alt="" />{#if said[one]}<span class="said"><Words {...demo.look} size={demo.look.size * 0.5}>{said[one]}</Words></span>{/if}</span>{/snippet}
      <Card size="small" shape="wide" {picture} name={one} caption line={one === demo.language ? 'Chosen' : undefined} onclick={() => (demo.language = one)} />
    {/each}</Section>
    {#snippet size()}{#each [80, 100, 120, 150] as one (one)}<Cell label={`${one}%`} pressed={one === demo.look.size} onclick={() => (demo.look = { ...demo.look, size: one })} />{/each}{/snippet}
    {#snippet tint()}{#each colours() as { value, label, art } (value)}<Cell {label} {art} pressed={value === demo.look.tint} onclick={() => (demo.look = { ...demo.look, tint: value as typeof demo.look.tint })} />{/each}{/snippet}
    {#snippet on()}{#each behinds as { value, label } (value)}<Cell {label} pressed={value === demo.look.on} onclick={() => (demo.look = { ...demo.look, on: value })} />{/each}{/snippet}
    {#snippet late()}<Cell label="A little earlier" keeps onclick={() => demo.shift(-1)} /><Cell label="A little later" keeps onclick={() => demo.shift(1)} />{/snippet}
    <div class="under"><Button material="none" icon="uppercase" label="Size" menu={size} /><Button material="none" icon="sparkle" label="Colour" menu={tint} /><Button material="none" icon="layers" label="Behind" menu={on} /><Button material="none" icon="clock" label={demo.timing} menu={late} /></div>
  </div>
{:else if page === 'sound'}{@render choices('Sound', 'volume', tracks, demo.track, (to) => (demo.track = to))}
{:else}{@render choices('Quality', 'hd', sizes, demo.sharp, (to) => (demo.sharp = to))}{/if}

<style>
  .both { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); }
  .under { display: flex; flex-wrap: wrap; gap: var(--space-nest); padding-inline: var(--space-nest); }
  .one { position: relative; }
  .held { z-index: 1; }
  /* by hand: as large as the small cards beside it */
  .still { display: grid; height: calc(var(--size-card) / 2); aspect-ratio: 16 / 9; }
  img { min-width: 0; min-height: 0; width: 100%; height: 100%; object-fit: cover; grid-area: 1 / 1; }
  .said { grid-area: 1 / 1; align-self: end; justify-self: center; padding: var(--space-nest); text-align: center; }
</style>
