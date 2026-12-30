<!--
  A place to try ideas for effects quickly: a canvas with pieces of Coast on it, or the home page, and beside it the three layers with the same six controls for everything in them.
  Rain, snow, fog, clouds, lightning and fireworks are the kit's own. The rest are rough sketches. What there is and what it can be set to stands in `layers.ts`.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Edge, Fireworks, Fog, Frame, Hero, Icon, Page, Picker, Pill, screen, Section, Segmented, Side, Slider, Stack, Storm, Swap, Switch, Text, Weather, type EffectInk } from '../../coastal';
  import { effectInks } from '../../coastal/effects/inks';
  import { Background, startGround, Studio, type Beside } from '../../coastal/studio';
  import { hero } from '../for-you/media';
  import { featured, heroOf, titles } from '../search/brain/library';
  import Poster from '../title/Poster.svelte';
  import { layers, starts, startWith, usualOf, type Control, type ItemName } from './layers';
  import Sketches from './Sketches.svelte';
  const small = $derived(screen.narrow);
  let open = $state(untrack(() => !small)), beside = $state.raw<Beside>(), ground = $state.raw(startGround), on = $state('canvas');
  const asked = new URLSearchParams(location.search).get('start') ?? '', first = asked in starts ? asked : 'christmas';
  let start = $state(first), set = $state(startWith(first)), shown = $state<Partial<Record<ItemName, boolean>>>({});
  const begin = (name: string) => { start = name; set = startWith(name); };
  const inks = effectInks.map((ink) => ({ value: ink, label: ink[0]!.toUpperCase() + ink.slice(1) }));
  // Showers: it falls for a while, and then it does not.
  let shower = $state(true);
  $effect(() => { let timer: ReturnType<typeof setTimeout>; const turn = () => { shower = !shower; timer = setTimeout(turn, shower ? 6000 : 4000); }; timer = setTimeout(turn, 6000); return () => clearTimeout(timer); });
  const falls = (id: 'rain' | 'snow') => set[id].on && (set[id].timing === 'steady' || shower);
  const strikes = $derived(set.light.on && set.light.timing === 'bursts');
  /** Light in bursts is lightning, so only steady light is a glow. */
  const sketched = $derived({ ...set, light: { ...set.light, on: set.light.on && !strikes } });
  const cards = titles.filter(({ medium, tall, here }) => medium === 'watch' && tall && here), leads = featured.slice(0, 3).map((title) => heroOf(title));
  const names: Record<Control, string> = { amount: 'Amount', colours: 'Colours', wind: 'Wind', timing: 'Timing', builds: 'Builds up', reacts: 'Reacts' };
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && !event.defaultPrevented) open = false; }} />

{#snippet control(id: ItemName, what: Control)}
  {@const now = set[id]}
  {#if what === 'amount'}<Cell label={names.amount} value={`${now.amount}`}><Slider bind:value={now.amount} min={0} max={100} step={5} /></Cell>
  {:else if what === 'wind'}<Cell label={names.wind} value={`${now.wind}`}><Slider bind:value={now.wind} min={-100} max={100} step={5} /></Cell>
  {:else if what === 'colours'}<Picker label={names.colours} options={inks} all="All" bind:value={() => now.colours as string[], (to) => { if (to?.length) now.colours = to as EffectInk[]; }} />
  {:else if what === 'timing'}<Cell label={names.timing}><Segmented size="small" label={names.timing} options={[{ value: 'steady', label: 'Steady' }, { value: 'bursts', label: 'Bursts' }]} bind:value={() => now.timing as string, (to) => (now.timing = to as 'steady' | 'bursts')} /></Cell>
  {:else}<Cell label={names[what]}><Switch bind:on={now[what]} /></Cell>{/if}
{/snippet}

{#snippet options()}
  <Stack>
    <Cells>
      <Picker label="Start from" options={Object.entries(starts).map(([value, { label }]) => ({ value, label }))} bind:value={() => start, (to) => begin(to as string)} />
      <Cell label="Shown on"><Segmented size="small" label="Shown on" options={[{ value: 'canvas', label: 'Canvas' }, { value: 'home', label: 'Home' }]} bind:value={on} /></Cell>
      {#if on === 'canvas'}<Background bind:ground />{/if}
    </Cells>
    {#each layers as layer (layer.id)}
      <Cells title={layer.label} message={layer.says}>
        {#each layer.items as { id, label, has } (id)}
          <!-- Opening one that is off turns it on, since that is why someone opens it. -->
          <Cell {label} value={set[id].on ? 'On' : 'Off'} bind:open={() => !!shown[id], (to) => (shown[id] = to)} onclick={() => { if (!shown[id]) set[id].on = true; }}>
            {#snippet details()}
              <Cell label="On" onreset={set[id].on && JSON.stringify({ ...set[id] }) !== JSON.stringify({ ...usualOf(id), on: true }) ? () => (set[id] = { ...usualOf(id), on: true }) : undefined}><Switch bind:on={set[id].on} /></Cell>
              {#each has as what (what)}{@render control(id, what)}{/each}
            {/snippet}
          </Cell>
        {/each}
      </Cells>
    {/each}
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
{#snippet sfx()}
  <Storm rain={0} gale={0} clouds={set.clouds.on ? set.clouds.amount : 0} often={strikes ? set.light.amount : 0} bright={65} colours={set.light.colours} wind={set.clouds.wind} shown={set.clouds.on || strikes} />
  <Fireworks strength={set.fireworks.amount} often={set.fireworks.timing === 'steady' ? 100 : 40} sparks={set.fireworks.reacts ? 100 : 0} colours={set.fireworks.colours} wind={set.fireworks.wind} shown={set.fireworks.on} />
  <Fog strength={set.fog.amount} colours={set.fog.colours} wind={set.fog.wind} reacts={set.fog.reacts} shown={set.fog.on} />
  <Weather kind="rain" strength={set.rain.amount} pours={set.rain.amount > 80} settles={set.rain.builds ? 100 : 0} wind={set.rain.wind} shown={falls('rain')} />
  <Weather kind="snow" strength={set.snow.amount} settles={set.snow.builds ? 100 : 0} wind={set.snow.wind} reacts={set.snow.reacts} shown={falls('snow')} />
  <Sketches set={sketched} />
{/snippet}

<Frame {content} {blur} {hub} {pill} {sfx} />
