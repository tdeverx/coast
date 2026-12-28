<!-- What always stands at the top left: back where there is a way back, the ways to see the page, and the search. Nothing is there before someone types. Every place it finds is the same cell with its picture: home, what is upcoming, the types, and each genre, studio and network. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { Search, Tiles, screen, type IconName, type TileContent } from '../../coastal';
  import * as pool from '../row-styles/pool';
  import { useCore } from './core.svelte';
  import { hereIn, networks, studios, type House } from './houses';
  import { parts, all as everything, genres } from './library';
  import { isHere } from './here';
  import { works, type Kind } from './media';
  import { pages, type PageId } from './pages';
  import Ways from './Ways.svelte';
  let { room }: { room?: number } = $props();
  const core = useCore();
  type List = 'genres' | 'studios' | 'networks';
  /** Which list someone went into. */
  let within = $state<List>(), cursor = $state(0);
  /** One place to go. Wherever it stands in here it is the same cell, with its picture. */
  type Line = { value: string; label: string; icon: IconName; /** How many of it are in the library. */ many?: number; art?: string };
  const isKind = (value: string): value is Kind => value in works;
  const types: Line[] = parts.map(({ value, label, icon }) => {
    const arts = isKind(value) ? works[value].filter(({ id }) => isHere(value, id)).map(({ wide, art }) => wide ?? art) : pool.screen.filter(({ id, kind }) => kind === value && isHere('screen', id)).map(({ wide }) => wide ?? undefined);
    return { value, label, icon, many: arts.length, art: arts.find(Boolean) };
  });
  const shelf = (value: string) => core.go({ page: 'discover', id: value });
  /** The largest first. */
  const kinds: Line[] = genres.map((name, at) => ({ value: name, label: name, icon: 'layers' as const, many: everything.filter(({ genres }) => genres.includes(at)).length, art: pool.screen.find((one) => one.wide && one.genres[0] === name)?.wide ?? undefined })).filter(({ many }) => many > 2).sort((one, other) => other.many - one.many);
  const madeBy = (all: House[], icon: IconName): Line[] => all.map((one) => ({ value: one.name, label: one.name, icon, many: hereIn(one).length, art: hereIn(one).find(({ wide }) => wide)?.wide ?? undefined }));
  const lists: Record<List, { label: string; icon: IconName; page: 'genre' | 'studio'; all: Line[] }> = {
    genres: { label: 'Genres', icon: 'layers', page: 'genre', all: kinds }, studios: { label: 'Studios', icon: 'film', page: 'studio', all: madeBy(studios, 'film') }, networks: { label: 'Networks', icon: 'globe', page: 'studio', all: madeBy(networks, 'globe') },
  };
  const names = Object.keys(lists) as List[];
  const icons = { book: 'book', comic: 'comic', album: 'music', game: 'gamepad' } as const;

  type Found = TileContent & { run: () => void };
  /** The one someone is at has a tick. */
  const isAt = (page: PageId, value?: string) => (page === 'for-you' ? core.at.page === 'for-you' || core.at.page === 'guide' : page === 'discover' ? (core.isLibrary ? core.asked.part : core.at.page === 'discover' && core.kindNow) === value : core.at.page === page && core.at.id === value);
  const cell = (page: PageId, { value, label, icon, many, art }: Line): Found => ({ id: `${page}-${value.replace(/\W+/g, '-')}`, label, icon, line: many === undefined ? undefined : String(many), fit: 'row', art, shape: 'behind', fades: true, inline: true, here: isAt(page, value), run: () => { hide(); if (page === 'discover') shelf(value); else core.go({ page, id: page === 'for-you' || page === 'guide' ? undefined : value }); } });
  const home: Line = { value: 'home', label: pages['for-you'].name, icon: pages['for-you'].icon, art: pool.one('zootopia').wide ?? undefined };
  const next: Line = { value: 'upcoming', label: pages.guide.name, icon: 'calendar', art: pool.shows.find(({ wide }) => wide)?.wide ?? undefined };
  const into = (list: List): Found => { const { label, icon, all } = lists[list]; return { ...cell('for-you', { value: list, label, icon, many: all.length, art: all.find(({ art }, i) => art && i > 0)?.art }), here: false, opens: true, run: () => { within = list; core.query = ''; cursor = 0; input?.focus({ preventScroll: true }); } }; };
  /** Nothing before anything is typed. In a list, all of that list, or what of it has that name. */
  const found = $derived.by((): Found[] => {
    const text = core.query.trim().toLowerCase();
    const has = (name: string) => name.toLowerCase().split(' ').some((word) => word.startsWith(text)) || name.toLowerCase().startsWith(text);
    if (within) return lists[within].all.filter(({ label }) => has(label)).map((one) => cell(lists[within!].page, one));
    if (!text) return [];
    return [
      ...(has(home.label) ? [cell('for-you', home)] : []), ...(has(next.label) ? [cell('guide', next)] : []),
      ...types.filter(({ label }) => has(label)).map((one) => cell('discover', one)),
      ...names.filter((list) => has(lists[list].label)).map(into),
      ...names.flatMap((list) => lists[list].all.filter(({ label }) => has(label)).slice(0, 2).map((one) => cell(lists[list].page, one))),
      ...pool.screen.filter(({ name }) => has(name)).slice(0, 7).map((title): Found => ({ id: `found-${title.id}`, label: title.name, line: pool.factsOf(title), icon: 'film', fit: 'row', shape: 'poster', art: title.tall ?? undefined, run: () => { hide(); core.open(title.id); } })),
      ...(Object.keys(works) as Kind[]).flatMap((kind) => works[kind].filter(({ name }) => has(name)).slice(0, 3)).map((work): Found => ({ id: `found-${work.kind}-${work.id}`, label: work.name, line: work.line, icon: icons[work.kind], fit: 'row', shape: work.kind === 'album' ? 'square' : 'poster', art: work.art, run: () => { hide(); core.openWork(work.kind, work.id); } })),
    ];
  });
  let input = $state<HTMLInputElement>(), button = $state<HTMLElement>();
  const show = async () => { core.searching = true; core.hub = false; cursor = 0; await tick(); if (matchMedia('(pointer: fine)').matches) input?.focus({ preventScroll: true }); };
  const up = () => { if (!within) return; cursor = 0; within = undefined; core.query = ''; };
  const hide = () => { core.searching = false; core.query = ''; within = undefined; input?.blur(); };
  const pick = (tile: Found | undefined) => tile?.run();
  const keys = (event: KeyboardEvent) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (by && found.length) { event.preventDefault(); cursor = (cursor + by + found.length) % found.length; }
    else if (event.key === 'Enter') pick(found[Math.min(cursor, found.length - 1)]);
    else if (event.key === 'Backspace' && within && !core.query) { event.preventDefault(); up(); }
    else if (event.key === 'Escape') { event.stopPropagation(); if (within) return up(); hide(); button?.focus({ preventScroll: true }); }
  };
</script>

<svelte:window onkeydown={(event) => { if (event.key === '/' && !(event.target as Element).closest?.('input')) { event.preventDefault(); void show(); } }} />

{#snippet aside(taken: boolean, into: HTMLElement | undefined)}<Ways {taken} {into} />{/snippet}

<Search aside={core.ways.length ? aside : undefined} open={core.searching} label="Search and go" about="Places and titles" hint="Search" said={!core.searching && core.says ? core.here : undefined} query={core.query} small={screen.phone && 'beside'} {room} before={core.before} onreturn={core.back} path={within ? [{ id: within, name: lists[within].label }] : []}
  list={core.searching && (within || core.query.trim()) ? found : undefined} view={within ?? 'found'} active={found.length ? found[Math.min(cursor, found.length - 1)]!.id : undefined} bind:input bind:element={button}
  onopen={show} onclose={hide} ontype={(text) => { core.query = text; cursor = 0; }} onback={up} onkeydown={keys}>
  {#snippet children(list, now)}<Tiles tiles={list} {now} lit={Math.min(cursor, list.length - 1)} empty="Nothing called that" onpick={pick} onpoint={(at) => (cursor = at)} />{/snippet}
</Search>
