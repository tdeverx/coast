<!-- Clubs in Coast, five takes by number. Each begins where clubs live, and a press on one opens it. At the foot: which take, which club it is tried with, and a few words about it. `#3-club-book` in the address opens one. -->
<script lang="ts">
  import { Button, Cell, Dock, Edge, Frame, Group, Pill, Search, Segmented, Side, Stack, Stops, Surface, Swap, Text, Tiles, blurs, scheme, screen, theme, type TileContent } from '../../coastal';
  import { presets } from '../../src/next/settings/themes';
  import { app } from './app.svelte';
  import All from './All.svelte';
  import Ballot from './Ballot.svelte';
  import { YOU, clubs, face, icons, thing, wideOf } from './club.svelte';
  import Evening from './Evening.svelte';
  import Hub from './Hub.svelte';
  import Line from './Line.svelte';
  import New from './New.svelte';
  import Offer from './Offer.svelte';
  import People from './People.svelte';
  import Places from './Places.svelte';
  import { clubsWay, takes, ways, type Way } from './takes';
  import Talk from './Talk.svelte';
  import Turns from './Turns.svelte';

  const { dark } = presets[location.hash.includes('glass') ? 1 : 0]!; scheme.now = 'dark'; Object.assign(theme, { primary: dark.primary, secondary: dark.secondary, controls: dark.controls, does: dark.does }); blurs.none = true;
  /** Without the bar at the foot, for a picture of it. */
  const plain = location.hash.endsWith('plain');
  let wide = $state(0), searching = $state(false), query = $state(''), cursor = $state(0), line = $state<Stops>(), away = $state<'up' | 'down'>();
  const take = $derived(app.take), paged = $derived(app.inside && !take.side), places = $derived(take.way === 'clubs' ? [...ways, clubsWay] : ways), home = $derived(take.way ? places.find(({ value }) => value === take.way)!.label : 'Your profile');
  const names = { talk: () => app.club.name, new: () => 'New club', offer: () => 'Suggest something', people: () => app.club.name, hub: () => 'Friends' };
  type Found = TileContent & { run: () => void };
  const found = $derived.by((): Found[] => {
    const text = query.trim().toLowerCase(), has = (name: string) => name.toLowerCase().split(' ').some((word) => word.startsWith(text)) || name.toLowerCase().startsWith(text);
    if (!text) return [];
    return [...clubs.filter(({ name, now }) => has(name) || has('clubs') || has(now!.name)).map((club): Found => ({ id: club.id, label: club.name, line: 'Club', icon: 'flag', fit: 'row', art: wideOf(club.now!), shape: 'behind', fades: true, run: () => { hide(); app.open(club); } })),
      ...clubs.map(({ now }) => now!).filter(({ name }) => has(name)).map((one): Found => ({ id: one.id, label: one.name, line: one.by ?? String(one.year), icon: icons[one.kind], fit: 'row', art: one.tall, shape: 'poster', run: hide }))];
  });
  let input = $state<HTMLInputElement>();
  const show = async () => { app.beside = undefined; searching = true; cursor = 0; setTimeout(() => input?.focus({ preventScroll: true })); }, hide = () => { searching = false; query = ''; };
  const keys = (event: KeyboardEvent) => { const by = { ArrowDown: 1, ArrowUp: -1 }[event.key]; if (by && found.length) { event.preventDefault(); cursor = (cursor + by + found.length) % found.length; } else if (event.key === 'Enter') found[cursor]?.run(); else if (event.key === 'Escape') hide(); };
  const press = (event: KeyboardEvent) => { if (event.metaKey || event.ctrlKey || event.altKey || (event.target as Element).matches?.('input, textarea')) return; const no = Number(event.key); if (no && no <= takes.length) app.go(no); else if (event.key === '0') app.show(); else if (!app.all && event.target === document.body && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) app.go(take.no + (event.key === 'ArrowLeft' ? -1 : 1)); else if (event.key === 'Escape') { if (app.beside) app.close(); else if (app.inside) app.home(); else app.show(); } };
</script>

<svelte:window onkeydown={press} onhashchange={app.hear} />
{#snippet content()}<Swap id={app.all ? 'all' : `${take.no} ${app.way ?? ''} ${paged ? app.club.id : ''}`} what={{ take, all: app.all, club: paged ? app.club : undefined }}>{#snippet children({ take, club, all })}
  {#if all}<All />{:else if !club}<Places />{:else if take.no === 1}<Evening {club} />{:else if take.no === 2}<Line {club} bind:line bind:away />{:else if take.no === 3}<Ballot {club} />{:else}<Turns {club} />{/if}
{/snippet}</Swap>{/snippet}
{#snippet aside(taken: boolean, into: HTMLElement | undefined)}<Group gap="gap">
  {#if take.way && !paged}<Segmented label="How to see it" bare options={places} connected={taken} from={into} bind:value={() => app.way ?? take.way!, (to) => { app.way = to === take.way ? undefined : to as Way; scrollTo(0, 0); }} />{/if}
  {#if paged && take.no === 2 && away}<Button icon="clock" label="Now" connected={taken} from={into} onclick={() => line?.back()} />{/if}
</Group>{/snippet}
{#snippet bar()}{#if !app.all}<Dock at="top" whole={screen.phone && searching} leave={wide}>{#snippet beside(room)}
  <Search open={searching} label="Search and go" about="Clubs and titles" hint="Search" icon="find" {query} small={screen.phone && 'beside'} {room} {aside} before={paged ? home : !take.way ? 'For You' : undefined} onreturn={() => (paged ? app.home() : app.go(1))} list={searching && query.trim() ? found : undefined} view="found" active={found[cursor]?.id} bind:input onopen={() => void show()} onclose={hide} ontype={(text) => { query = text; cursor = 0; }} onback={() => {}} onkeydown={keys}>
    {#snippet children(list, now)}<Tiles tiles={list} {now} lit={cursor} empty="Nothing called that" onpick={(tile) => tile.run()} onpoint={(at) => { cursor = at; }} />{/snippet}
  </Search>
{/snippet}</Dock>{/if}{/snippet}
{#snippet blur()}<Edge at="right" shade shown={!!app.beside} />{/snippet}
{#snippet pill()}{#if !app.all}<Dock at="top" bind:width={wide}>{#snippet end()}
  <Pill you={{ name: YOU, art: face(YOU).art }} label={take.side ? 'Your clubs and friends' : 'Your friends'} pressed={!!app.beside} onclick={() => (app.beside ? app.close() : (app.beside = 'hub'))}>
    {#snippet beside(connected)}<Surface material="glass" shape="circle" label="Close" {connected} onclick={app.close}><Button bare material="none" icon="close" label="Close" onclick={app.close} /></Surface>{/snippet}
  </Pill>
{/snippet}</Dock>{/if}{/snippet}
{#snippet inner()}{#if app.beside === 'talk'}<Talk club={app.club} whole={take.side} />{:else if app.beside === 'new'}<New />{:else if app.beside === 'offer'}<Offer club={app.club} />{:else if app.beside === 'people'}<People club={app.club} />{/if}{/snippet}
{#snippet hub()}<Side label="Your hub" open={!!app.beside} onclose={app.close} deeper={app.beside && app.beside !== 'hub' ? { id: `${app.beside} ${app.club.id}`, title: names[app.beside](), content: inner } : undefined} back={app.beside && app.beside !== 'hub' ? () => { if (take.side) { const on = app.beside === 'offer'; app.beside = on ? 'talk' : 'hub'; if (!on) { app.inside = false; app.write(); } } else app.close(); } : undefined}><Hub /></Side>{/snippet}
{#snippet tried()}{#each clubs as one (one.id)}<Cell icon={icons[one.now!.kind]} label={one.name} line={one.now!.name} pressed={one === app.club} onclick={() => { if (app.inside) app.open(one); else { app.club = one; app.open(one); } }} />{/each}{/snippet}
{#snippet looks()}{#each [['feature', 'Feature cards', 'Large, on a wall of their titles'], ['wall', 'Library cards', 'The name cut out of that wall'], ['picture', 'Picture cards', 'As it was before']] as const as [id, label, line] (id)}<Cell icon="image" {label} {line} pressed={app.look === id} onclick={() => { app.look = id; }} />{/each}{/snippet}
{#snippet about()}<div class="about"><Stack><Text role="title" as="h2">{take.no}. {take.name}</Text><Text as="p" role="read"><b>Where it lives.</b> {take.lives}</Text><Text as="p" role="read"><b>What comes first.</b> {take.leads}</Text><Text as="p" role="read"><b>Good for.</b> {take.suits}</Text><Text as="p" role="read"><b>The catch.</b> {take.costs}</Text></Stack></div>{/snippet}
{#snippet toast()}{#if !plain && !(screen.phone && (app.beside || searching))}<Dock at="bottom"><Stack center><Stack across gap="nest">
  <Segmented label="Which take" options={[{ value: 'all', label: 'All' }, ...takes.map(({ no }) => ({ value: String(no), label: String(no) }))]} bind:value={() => (app.all ? 'all' : String(take.no)), (to) => (to === 'all' ? app.show() : app.go(Number(to)))} />
  {#if !app.all}<Button icon="info" label={take.name} bare={screen.phone} menu={about} />{#if take.no === 1 && !app.inside && !app.way}<Button bare icon="image" label="How clubs look" menu={looks} />{:else}<Button bare icon={icons[app.club.now!.kind]} label="Which club" menu={tried} />{/if}{/if}
</Stack></Stack></Dock>{/if}{/snippet}
<Frame {content} {bar} {blur} {pill} {hub} {toast} />

<style>
  .about { padding: var(--space-gap); }
  b { font: var(--text-body); }
</style>
