<!--
  A place to try ideas for effects quickly: a canvas with pieces of Coast on it, or the home page, and beside it all effects in three layers, and under them the controls of the one that is picked, always the same ones in the same place.
  Rain, snow, fog, clouds, lightning and fireworks are the kit's own. The rest is only here, see `Sketches.svelte`. What there is and what it can be set to stands in `layers.ts`.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Edge, Fireworks, Fog, Frame, Hero, Icon, Page, Picker, Pill, screen, Section, Segmented, Side, Slider, Stack, Storm, Surface, Swap, Switch, Text, Tiles, Weather, type EffectInk } from '../../coastal';
  import { effectInks } from '../../coastal/effects/inks';
  import { Background, startGround, Studio, type Beside } from '../../coastal/studio';
  import { hero } from '../for-you/media';
  import { featured, heroOf, titles } from '../search/brain/library';
  import Poster from '../title/Poster.svelte';
  import { drawn, layers, starts, startWith, tried, usualOf, type Control, type ItemName } from './layers';
  import Sketches from './Sketches.svelte';
  const small = $derived(screen.narrow);
  let open = $state(untrack(() => !small)), beside = $state.raw<Beside>(), ground = $state.raw(startGround), on = $state('canvas');
  const asked = new URLSearchParams(location.search).get('start') ?? '', first = asked in starts ? asked : 'christmas';
  let start = $state(first), set = $state(startWith(first)), wind = $state(starts[first]!.wind);
  const firstOn = () => shownItems.find(({ id }) => set[id].on)?.id ?? 'light', shownItems = layers.flatMap(({ items }) => items);
  let picked = $state<ItemName>(untrack(firstOn));
  const begin = (name: string) => { start = name; set = startWith(name); wind = starts[name]!.wind; picked = firstOn(); };
  const tiles = $derived(layers.flatMap(({ label: above, items }) => items.map(({ id, label, icon }, i) => ({ id, label, icon, fit: 'tile' as const, here: set[id].on, above: i ? undefined : above, says: `${label}, ${set[id].on ? 'on' : 'off'}` }))));
  /** Picking one that is off turns it on, since that is why someone picks it. Once more turns it off. */
  const pick = (id: ItemName) => { set[id].on = picked !== id || !set[id].on; picked = id; };
  const now = $derived(drawn(set, wind));
  const inks = effectInks.map((ink) => ({ value: ink, label: ink[0]!.toUpperCase() + ink.slice(1) }));
  // Showers: it falls for a while, and then it does not.
  let shower = $state(true);
  $effect(() => { let timer: ReturnType<typeof setTimeout>; const turn = () => { shower = !shower; timer = setTimeout(turn, shower ? 6000 : 4000); }; timer = setTimeout(turn, 6000); return () => clearTimeout(timer); });
  const falls = (id: 'rain' | 'snow') => now[id].on && (now[id].timing === 'steady' || shower);
  const strikes = $derived(set.light.on && set.light.timing === 'bursts');
  /** Light in bursts is lightning, so only steady light is a glow. */
  const sketched = $derived({ ...now, light: { ...now.light, on: now.light.on && !strikes } });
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
      {#if tried.oneWind}<Cell label="Wind" value={`${wind}`}><Slider bind:value={wind} min={-100} max={100} step={5} /></Cell>{/if}
    </Cells>
    <Surface material="glass" size="panel" nest="tight"><div role="listbox" aria-label="Effects" aria-multiselectable="true"><Tiles {tiles} lit={tiles.findIndex(({ id }) => id === picked)} empty="No effects" onpick={({ id }) => pick(id)} /></div></Surface>
    {@const one = shownItems.find(({ id }) => id === picked)!}
    <Cells title={one.label} message={tried.leftBehind && one.has.includes('builds') && (picked === 'rain' || picked === 'snow') ? 'With the amount at 0, only what has built up stays.' : undefined}>
      <Swap id={picked} what={one}>{#snippet children({ id, has })}
        <Cell label="On" onreset={set[id].on && JSON.stringify({ ...set[id], wind: 0 }) !== JSON.stringify({ ...usualOf(id), wind: 0, on: true }) ? () => (set[id] = { ...usualOf(id), wind: set[id].wind, on: true }) : undefined}><Switch bind:on={set[id].on} /></Cell>
        {#each has as what (what)}{@render control(id, what)}{/each}
      {/snippet}</Swap>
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
{#snippet sfx()}
  <Storm rain={0} gale={0} clouds={now.clouds.on ? now.clouds.amount : 0} often={strikes ? now.light.amount : 0} bright={65} colours={now.light.colours} wind={now.clouds.wind} shown={now.clouds.on || strikes} />
  <Fireworks strength={now.fireworks.amount} often={now.fireworks.timing === 'steady' ? 100 : 40} sparks={now.fireworks.reacts ? 100 : 0} colours={now.fireworks.colours} wind={now.fireworks.wind} shown={now.fireworks.on} />
  <Fog strength={now.fog.amount} colours={now.fog.colours} wind={now.fog.wind} reacts={now.fog.reacts} shown={now.fog.on} />
  <Weather kind="rain" strength={now.rain.amount} pours={now.rain.amount > 80} settles={now.rain.builds && !tried.leftBehind ? 100 : 0} wind={now.rain.wind} shown={falls('rain')} />
  <Weather kind="snow" strength={now.snow.amount} settles={now.snow.builds && !tried.leftBehind ? 100 : 0} wind={now.snow.wind} reacts={now.snow.reacts} shown={falls('snow')} />
  <Sketches set={sketched} />
{/snippet}

<Frame {content} {blur} {hub} {pill} {sfx} />
