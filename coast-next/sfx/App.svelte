<!--
  A place to try effects quickly, with only snow for now: a canvas with pieces of Coast on it, or the home page, and beside it what the snow and the wind can be set to.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Edge, Frame, Hero, Icon, Page, Pill, screen, Section, Segmented, Side, Slider, Stack, Swap, Switch, Text } from '../../coastal';
  import { Background, startGround, Studio, type Beside } from '../../coastal/studio';
  import { hero } from '../for-you/media';
  import { featured, heroOf, titles } from '../search/brain/library';
  import Poster from '../title/Poster.svelte';
  import Effect from './engine/Effect.svelte';
  import type { Settings } from './engine/matter';
  import { look } from './snow/look';
  import { snow, usual } from './snow/matter';
  const small = $derived(screen.narrow);
  let open = $state(untrack(() => !small)), beside = $state.raw<Beside>(), ground = $state.raw(startGround), on = $state('canvas');
  let set = $state<Settings>({ ...usual });
  const cards = titles.filter(({ medium, tall, here }) => medium === 'watch' && tall && here), leads = featured.slice(0, 3).map((title) => heroOf(title));
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && !event.defaultPrevented) open = false; }} />

{#snippet amount(label: string, what: Exclude<keyof Settings, 'wraps'>, min = 0)}
  <Cell {label} value={`${set[what]}`} onreset={set[what] === usual[what] ? undefined : () => (set[what] = usual[what])}><Slider bind:value={set[what]} {min} max={100} step={5} /></Cell>
{/snippet}
{#snippet options()}
  <Stack>
    <Cells title="Snow">
      {@render amount('Falls', 'falls')}
      {@render amount('Builds up', 'builds')}
      <Cell label="Wraps corners"><Switch label="Wraps corners" bind:on={() => !!set.wraps, (on) => (set.wraps = on)} /></Cell>
    </Cells>
    <Cells title="Pointer">
      {@render amount('Falling snow', 'stirs')}
      {@render amount('Lying snow', 'brushes')}
    </Cells>
    <Cells title="Wind" message="Speed is how far it carries the snow, to the left below 0. Strength is how hard it gusts, and how much lying snow it takes along.">
      {@render amount('Speed', 'speed', -100)}
      {@render amount('Strength', 'strength')}
    </Cells>
    <Cells title="Canvas">
      <Cell label="Shown on"><Segmented size="small" label="Shown on" options={[{ value: 'canvas', label: 'Canvas' }, { value: 'home', label: 'Home' }]} bind:value={on} /></Cell>
      {#if on === 'canvas'}<Background bind:ground />{/if}
    </Cells>
  </Stack>
{/snippet}

{#snippet posters(from: number, many: number)}{#each cards.slice(from, from + many) as title (title.id)}<Poster {title} saved={false} onopen={() => {}} onplay={() => {}} onsave={() => {}} />{/each}{/snippet}
{#snippet pieces()}
  <Stack>
    <Stack across><Button icon="play" label="Play" tinted /><Button icon="info" label="Learn more" /><Button bare icon="plus" label="Save" /></Stack>
    <Stack across>{@render posters(0, small ? 2 : 4)}</Stack>
    <Cells label="Some lines"><Cell icon="bell" label="New episode" value="Today" /><Cell icon="settings" label="Settings" opens /></Cells>
  </Stack>
{/snippet}
{#snippet content()}
  <Swap id={on} what={{ on }}>{#snippet children(now)}
    {#if now.on === 'home'}
      {#snippet top()}<Hero titles={leads} covered={false}>{#snippet actions()}<Button material="clear" icon="info" label="Learn more" />{/snippet}</Hero>{/snippet}
      <Page hero={top} aside={open && !small}>
        <Section title="New to you">{@render posters(0, 9)}</Section>
        <Section title="With friends">{@render posters(3, 9)}</Section>
      </Page>
    {:else}<Studio id="sfx" title="SFX studio" full art={hero.wide} {ground} {open} onbeside={(to) => (beside = to)} {options}>{@render pieces()}</Studio>{/if}
  {/snippet}</Swap>
{/snippet}
{#snippet blur()}<Edge at="right" shade shown={open} />{/snippet}
{#snippet hub()}<Side label="SFX studio" {open} onclose={small ? () => (open = false) : undefined} preview={beside?.preview}>{@render options()}</Side>{/snippet}
{#snippet pill()}<Pill label={open ? 'Close' : 'Options'} upright={open} pressed={open} onclick={() => (open = !open)}><Swap fit id={String(open)} what={{ open }}>{#snippet children({ open })}{#if open}<Icon name="close" />{:else}<Stack across gap="nest"><Icon name="sliders" /><Text>Options</Text></Stack>{/if}{/snippet}</Swap></Pill>{/snippet}
{#snippet sfx()}<Effect matter={snow} {look} {set} />{/snippet}

<Frame {content} {blur} {hub} {pill} {sfx} />
