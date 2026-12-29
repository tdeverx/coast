<!-- 4: the pill itself becomes the page, as it does for the chat. Nothing stands over the film. -->
<script lang="ts">
  import { Button, Cell, Media, screen, Segmented, Surface, Text } from '../../coastal';
  import { colours } from '../../src/next/settings/colours';
  import { behinds, languages, sizes, tracks, type Demo, type Page } from './demo.svelte';
  import More from './More.svelte';
  import { useOrder } from './order.svelte';
  let { demo, page, onback }: { demo: Demo; page: Page; onback: () => void } = $props();
  const order = useOrder((id, by) => demo.move(id, by), 'x');
  const names: Record<Page, string> = { queue: 'Queue', subtitles: 'Subtitles', sound: 'Sound', quality: 'Quality' };
  const choice = (all: string[]) => all.map((one) => ({ value: one, label: one }));
  let strip = $state<HTMLElement>();
  $effect(() => { void demo.on; const now = strip?.querySelector<HTMLElement>('[data-now]'); if (strip && now) strip.scrollLeft = now.offsetLeft - strip.offsetLeft; });
</script>

{#snippet more()}<More {demo} />{/snippet}
{#snippet size()}{#each [80, 100, 120, 150] as one (one)}<Cell label={`${one}%`} pressed={one === demo.look.size} onclick={() => (demo.look = { ...demo.look, size: one })} />{/each}{/snippet}
{#snippet look()}
  {#snippet tint()}{#each colours() as { value, label, art } (value)}<Cell {label} {art} pressed={value === demo.look.tint} onclick={() => (demo.look = { ...demo.look, tint: value as typeof demo.look.tint })} />{/each}{/snippet}
  {#each behinds as { value, label } (value)}<Cell {label} pressed={value === demo.look.on} onclick={() => (demo.look = { ...demo.look, on: value })} />{/each}
  <Cell icon="sparkle" label="Colour" menu={tint} />
{/snippet}
{#snippet late()}<Cell label="A little earlier" keeps onclick={() => demo.shift(-1)} /><Cell label="A little later" keeps onclick={() => demo.shift(1)} />{/snippet}

<div class="bar" class:phone={screen.phone}>
  <Button bare icon="left" label="Back to the controls" onclick={onback} />
  {#if screen.phone}<span class="name"><Text>{names[page]}</Text></span>{/if}
  <div class="most">
    {#if page === 'queue'}<div class="strip" bind:this={strip}>{#each demo.items as one (one.id)}{@const state = demo.state(one)}
      <div class="one" class:held={order.held === one.id} class:past={state === 'past'} data-now={state === 'now' || undefined} {@attach state === 'next' && demo.may && order.item(one.id)}>
        <Surface material="line" nest="tight" fit onclick={demo.may ? () => demo.play(one.id) : undefined}><span class="in" data-ends><Media size="control" shape="square" art={one.art} name="" /><span class="words"><Text lines={1}>{one.name}</Text><Text role="small" quiet lines={1}>{state === 'now' ? 'Playing' : one.line}</Text></span></span></Surface>
      </div>
    {/each}</div>
    {:else if page === 'subtitles'}<Segmented label="Subtitles" options={choice(languages)} bind:value={demo.language} />
    {:else if page === 'sound'}<Segmented label="Sound" options={choice(tracks)} bind:value={demo.track} />
    {:else}<Segmented label="Quality" options={choice(sizes)} bind:value={demo.sharp} />{/if}
  </div>
  {#if page === 'queue' && demo.may}<Button bare icon="plus" label="Add" menu={more} />
  {:else if page === 'subtitles' && demo.language !== 'Off'}<span class="sets"><Button bare icon="uppercase" label="Size" menu={size} /><Button bare icon="layers" label="Look" menu={look} /><Button bare icon="clock" label={`Timing, ${demo.timing}`} menu={late} /></span>{/if}
</div>

<style>
  .bar { display: flex; align-items: center; gap: var(--space-nest); min-width: 0; }
  /* What a party has at the end of the pill stands on its last line. */
  .bar:not(.phone), .phone .most { padding-inline-end: var(--clear, 0px); }
  .most { flex: 1; min-width: 0; }
  .strip { display: flex; gap: var(--space-nest); overflow-x: auto; scrollbar-width: none; overscroll-behavior-x: contain; }
  .one { position: relative; flex: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
  .held { z-index: 1; }
  .past { opacity: var(--opacity-rest); }
  .in { display: flex; align-items: center; gap: var(--space-nest); }
  .words { display: grid; max-width: var(--width-half); text-align: start; }
  .sets { display: flex; }
  .name { flex: 1; }
  .phone { flex-wrap: wrap; }
  .phone .most { order: 1; flex-basis: 100%; }
</style>
