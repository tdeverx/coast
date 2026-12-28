<!-- The page itself, laid out in one of the ways. What is on it is the same list each time. -->
<script lang="ts">
  import { Button, Cell, Cells, Flow, Hero, Page, Rows, Section, Stack, Text, screen, type Featured } from '../../coastal';
  import Row from '../row-styles/Row.svelte';
  import Top from '../row-styles/Top.svelte';
  import type { Stage } from './stage.svelte';
  import Canvas from './Canvas.svelte';
  import Thing from './Thing.svelte';
  import { earlier, lotsOf, rooms, type RoomId } from './things.svelte';
  import Today from './Today.svelte';
  let { stage, n, room }: { stage: Stage; n: number; room: RoomId } = $props();
  const { more, hub } = $derived(stage), aside = $derived(!!stage.trail.length || hub.open), nameOf = (id: string) => rooms.find((one) => one.id === id)!.name;
  const cards = (id: RoomId) => stage.of(id).filter(({ shape }) => !shape), shown = (id: RoomId) => stage.of(id).filter(({ shape }) => shape);
  const watching = $derived<Featured[]>(more.streams.length ? more.streams.map(({ id, name, art, who, on, how, mbps }) => ({ id, name, art, path: `${hub.running.people.one(who)!.name} is watching`, facts: [on, how, `${mbps} Mbps`] })) : [{ id: 'nobody', name: 'Nobody is watching', sky: 'clear', facts: ['Everything works', `Last backup ${hub.running.saved[0]?.when.toLowerCase()}`] }]);
  /** What needs you, in as many columns as there is room for. */
  const lots = $derived(screen.phone ? [stage.needs.slice(0, 4)].filter((lot) => lot.length) : [0, 1, 2].map((at) => stage.needs.filter((_, i) => i % 3 === at)).filter((lot) => lot.length));
  const happened = $derived(earlier(hub));
  const coming = $derived(stage.all.filter(({ next }) => next));
  type Step = { id: string; ways?: { id: string; label: string; steps: Step[] }[] };
  const steps: Step[] = [{ id: 'coast', ways: rooms.map(({ id, name }) => ({ id, label: name, steps: [{ id }] })) }];
  let whole = $state(true);
  const at = $derived(stage.thing(stage.trail[0])?.room);
</script>

{#snippet needs()}{#each lots as lot, i (i)}<Rows label="Needs you" notes={lot} />{:else}<Cells label="Needs you"><Cell icon="check" label="Nothing waits" /></Cells>{/each}{#if screen.phone && stage.needs.length > 4}{@render rest()}{/if}{/snippet}
{#snippet rest()}<Cells label="The rest"><Cell icon="more" label="All that needs you" value={String(stage.needs.length)} opens onclick={() => stage.open('needs')} /></Cells>{/snippet}
{#snippet before()}<Stack gap="nest"><Text role="title">Earlier</Text><Rows label="Earlier" notes={happened} /></Stack>{/snippet}
{#snippet many()}<Text quiet counts>{stage.needs.length}</Text>{/snippet}
{#snippet top()}<Hero titles={watching} covered={aside}>{#snippet actions(title)}{#if more.streams.length}<Button material="clear" icon="info" label="How it plays" onclick={() => stage.open(title.id)} />{/if}<Button material={more.streams.length ? undefined : 'clear'} bare={more.streams.length > 0} icon="history" label="Watched lately" onclick={() => stage.open('watching')} />{/snippet}</Hero>{/snippet}
{#snippet home()}<Top on="for-you" />{/snippet}

{#if n === 0}<Today {stage} />
{:else if n === 1}
  <Page hero={top} {aside}>
    <Section title="Needs you" list end={many} {aside}>{@render needs()}</Section>
    {#each rooms.slice(1) as { id, name } (id)}
      {#if shown(id).length}<Section title={name} {aside} steps>{#each shown(id) as one (one.id)}<Thing {one} {stage} />{/each}</Section>{/if}
      <Section title={shown(id).length ? 'Groups and joining' : name} {aside} steps>{#each cards(id) as one (one.id)}<Thing {one} {stage} />{/each}</Section>
    {/each}
  </Page>
{:else if n === 2}
  <Page hero={stage.fronted && room === 'now' ? top : undefined} {aside}>
    {#if room === 'now'}
      <Section title="Needs you" list end={many} {aside}>{@render needs()}</Section>
      {#if !stage.fronted}<Section title="Watching now" list="cards" {aside}>{#each shown('now') as one (one.id)}<Thing {one} {stage} grid />{:else}<Cells label="Watching now"><Cell icon="moon" label="Nobody" /></Cells>{/each}</Section>{/if}
      <Section title="More" list {aside}><Cells label="More">{#each cards('now') as one (one.id)}<Thing {one} {stage} line />{/each}</Cells></Section>
    {:else}
      {#if shown(room).length}<Section title="Everyone" list="cards" {aside}>{#each shown(room) as one (one.id)}<Thing {one} {stage} grid />{/each}</Section>{/if}
      {#each lotsOf(cards(room)) as { name, all } (name)}<Section title={name || nameOf(room)} alone={!name} list="cards" {aside}>{#each all as one (one.id)}<Thing {one} {stage} grid />{/each}</Section>{/each}
    {/if}
  </Page>
{:else if n === 3}
  <Page {aside}>
    {#each rooms as { id, name } (id)}
      <Section title={name} list {aside}>
        {#if id === 'now'}{@render needs()}{/if}
        {#if shown(id).length}<Cells label={id === 'now' ? 'Watching now' : 'Everyone'}>{#each shown(id) as one (one.id)}<Thing {one} {stage} line />{/each}</Cells>{/if}
        {#each lotsOf(cards(id)) as lot (lot.name)}<Cells title={lot.name || undefined} label={lot.name ? undefined : name}>{#each lot.all as one (one.id)}<Thing {one} {stage} line />{/each}</Cells>{/each}
      </Section>
    {/each}
  </Page>
{:else if n === 4}
  <Page {aside}>
    <Section title="Today" alone list {aside}>
      <!-- On a phone they stand under each other, so now comes first. -->
      {#if !screen.phone}{@render before()}{/if}
      <Stack><Stack gap="nest"><Text role="title">Now</Text><Cells label="Watching now">{#each shown('now') as one (one.id)}<Thing {one} {stage} line />{:else}<Cell icon="moon" label="Nobody is watching" />{/each}</Cells></Stack><Rows label="Needs you" notes={stage.needs.slice(0, 5)} />{#if stage.needs.length > 5}{@render rest()}{/if}</Stack>
      <Stack gap="nest"><Text role="title">Next</Text><Cells label="Next">{#each coming as one (one.id)}<Thing {one} {stage} line next />{/each}</Cells></Stack>
      {#if screen.phone}{@render before()}{/if}
    </Section>
    {#each rooms.slice(1) as { id, name } (id)}
      {#if shown(id).length}<Section title={name} {aside} steps>{#each shown(id) as one (one.id)}<Thing {one} {stage} />{/each}</Section>{/if}
      <Section title={shown(id).length ? 'Groups and joining' : name} {aside} steps>{#each cards(id).filter(({ next }) => !next) as one (one.id)}<Thing {one} {stage} />{/each}</Section>
    {/each}
  </Page>
{:else if n === 5}
  <Flow label="Everything Backstage holds" {steps} full {aside} at={at && at !== 'now' ? at : undefined} bind:whole>{#snippet children(step)}
    {#if step.id === 'coast'}<Cells label="Coast"><Cell icon="checkCircle" tone="success" label="Coast" value="Works" /><Cell icon="bell" label="Needs you" value={String(stage.needs.length)} opens open={stage.trail.includes('needs')} onclick={() => stage.open('needs')} /></Cells>
    {:else}<Cells label={nameOf(step.id)}>{#each lotsOf(stage.of(step.id as RoomId)) as { name, all } (name)}{#if name}<Cell heading label={name} />{/if}{#each all as one (one.id)}<Thing {one} {stage} line />{/each}{/each}</Cells>{/if}
  {/snippet}</Flow>
{:else if n === 7}<Canvas {stage} />
{:else}
  <Page hero={home}><Row of="cutout" look="like" on="for-you" /><Row of="large" look="worth" on="for-you" /><Row of="cards" look="usual" on="for-you" /></Page>
{/if}
