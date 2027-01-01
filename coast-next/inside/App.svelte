<!-- Eleven ways to look through what is inside one title. Top left which take, top right what it is tried with. `#4` in the address opens one, `#4-short` with something else in it. -->
<script lang="ts">
  import { Button, Cell, Dock, Frame, Stack, Text, blurs, scheme, screen, theme } from '../../coastal';
  import { presets } from '../../src/next/settings/themes';
  import Cards from './Cards.svelte';
  import { insideOf, insides, mine, large } from './data.svelte';
  import { takes } from './takes';
  import { up } from './up.svelte';

  const words = () => location.hash.slice(1).split('-'), glass = words().includes('glass');
  const { dark } = presets[glass ? 1 : 0]; scheme.now = 'dark'; Object.assign(theme, { primary: dark.primary, secondary: dark.secondary, controls: dark.controls, does: dark.does });
  blurs.none = true;
  const asked = () => takes.find(({ no }) => no === Number(words()[0])) ?? takes.find(({ no }) => no === 11)!, with_ = () => insides.find(({ id }) => words().includes(id))?.id;
  let take = $state.raw(asked()), what = $state(with_() ?? asked().starts), again = $state(0), room = $state(0);
  const inside = $derived(insideOf(what)), Page = $derived(take.page);
  const write = () => history.replaceState(null, '', `#${[take.no, what !== take.starts && what, glass && 'glass'].filter(Boolean).join('-')}`);
  const fresh = () => { up.now = undefined; mine.forget(); again++; scrollTo(0, 0); write(); };
  const go = (no: number) => { take = takes[(no - 1 + takes.length) % takes.length]!; what = take.starts; fresh(); };
  const fill = (id: string) => { what = id; fresh(); };
  const icons = { show: 'tv', album: 'music', comic: 'comic', collection: 'collection' } as const;
  const key = (event: KeyboardEvent) => { if (event.metaKey || event.ctrlKey || event.altKey || (event.target as Element).matches?.('input, textarea')) return; if (/^\d$/.test(event.key)) go(Number(event.key) || 10); };
</script>

<svelte:window onkeydown={key} onhashchange={() => { take = asked(); what = with_() ?? take.starts; fresh(); }} />
{#snippet content()}<div data-greys class="takes">{#key again}<Page {inside} />{/key}</div>{#if up.now}{#key up.now}<Cards what={up.now} onclose={() => { up.now = undefined; }} />{/key}{/if}{/snippet}
{#snippet list()}{#each takes as one (one.no)}<Cell number={one.no} label={one.name} line={screen.phone ? undefined : one.how} pressed={one === take} onclick={() => go(one.no)} />{/each}{/snippet}
{#snippet about()}<div class="about"><Stack><Text role="title" as="h2">{take.no}. {take.name}</Text><Text as="p" role="read">{take.how}</Text><Text as="p" role="read"><b>Good for.</b> {take.suits}</Text><Text as="p" role="read"><b>New here.</b> {take.needs}</Text></Stack></div>{/snippet}
{#snippet things()}{#each insides as one (one.id)}<Cell icon={icons[one.kind]} label={one.name} value={one.groups.length > 1 && one.kind === 'show' ? `${one.groups.length} seasons` : large(one.kind)} pressed={one.id === what} onclick={() => fill(one.id)} />{/each}{/snippet}
{#snippet start()}<Stack across gap="nest"><Button bare icon="left" label="Take before" onclick={() => go(take.no - 1)} /><Button label={screen.phone ? String(take.no) : `${take.no}. ${take.name}`} menu={list} /><Button bare icon="right" label="Next take" onclick={() => go(take.no + 1)} /></Stack>{/snippet}
{#snippet end()}<Stack across gap="nest"><Button bare icon="info" label="About this take" menu={about} />{#if inside.kind === 'show' || inside.kind === 'collection'}<Button bare icon={mine.shown ? 'eye' : 'eyeOff'} pressed={mine.shown} label={mine.shown ? 'Hide what you have not seen' : 'Show what you have not seen'} onclick={() => { mine.shown = !mine.shown; }} />{/if}<Button bare={screen.phone} icon={icons[inside.kind]} label={inside.name} menu={things} /></Stack>{/snippet}
{#snippet bar()}<Dock at="top" {start} leave={room} />{/snippet}
{#snippet pill()}<Dock at="top" {end} bind:width={room} />{/snippet}
<Frame {content} {bar} {pill} />

<style>
  .takes { pointer-events: auto; user-select: none; -webkit-user-select: none; }
  .about { padding: var(--space-gap); }
  b { font: var(--text-body); }
</style>
