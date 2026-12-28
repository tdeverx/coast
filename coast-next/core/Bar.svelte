<!-- What always stands at the top left: back where there is a way back, the ways to see the page, and the search. Nothing is there before someone types. Every place it finds is the same cell with its picture: home, what is upcoming, the types, and each genre, studio and network. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { Search, Tiles, screen, type TileContent } from '../../coastal';
  import * as pool from '../row-styles/pool';
  import { useCore } from './core.svelte';
  import { isHere } from './here';
  import { houseOf } from './houses';
  import { works, type Kind, type Work } from './media';
  import { pages, type PageId } from './pages';
  import { lists, names, types, isKind, isList, oneOf, type Inside, type Line, type List } from './places';
  import Sorts from './Sorts.svelte';
  import Ways from './Ways.svelte';
  import { YOU, someone, names as people } from '../company/data';
  let { room }: { room?: number } = $props();
  const core = useCore();
  /** What it searches in, and whether all of that is listed before anything is typed: only when someone asked for that, not where they already are. */
  let within = $state<Inside>(), listed = $state(false), cursor = $state(0);
  const shelf = (value: string) => core.go({ page: 'discover', id: value });
  const icons = { book: 'book', comic: 'comic', album: 'music', game: 'gamepad' } as const;

  type Found = TileContent & { run: () => void };
  /** The one someone is at has a tick. */
  const isAt = (page: PageId, value?: string) => (page === 'for-you' ? core.at.page === 'for-you' || core.at.page === 'guide' : page === 'discover' ? (core.isLibrary ? core.asked.part : core.at.page === 'discover' && core.kindNow) === value : core.at.page === page && core.at.id === value);
  const cell = (page: PageId, { value, label, icon, many, art }: Line): Found => ({ id: `${page}-${value.replace(/\W+/g, '-')}`, label, icon, line: many === undefined ? undefined : String(many), fit: 'row', art, shape: 'behind', fades: true, inline: true, here: isAt(page, value), run: () => { hide(); if (page === 'discover') shelf(value); else core.go({ page, id: page === 'for-you' || page === 'guide' ? undefined : value }); } });
  const home: Line = { value: 'home', label: pages['for-you'].name, icon: pages['for-you'].icon, art: pool.one('zootopia').wide ?? undefined };
  const next: Line = { value: 'upcoming', label: pages.guide.name, icon: 'calendar', art: pool.shows.find(({ wide }) => wide)?.wide ?? undefined };
  const into = (list: List): Found => { const { label, icon, all } = lists[list]; return { ...cell('for-you', { value: list, label, icon, many: all.length, art: all.find(({ art }, i) => art && i > 0)?.art }), here: false, opens: true, run: () => { within = list; listed = true; core.query = ''; cursor = 0; input?.focus({ preventScroll: true }); } }; };
  const titleCell = (title: (typeof pool.screen)[number]): Found => ({ id: `found-${title.id}`, label: title.name, line: pool.factsOf(title), icon: 'film', fit: 'row', shape: 'poster', art: title.tall ?? undefined, run: () => { hide(); core.open(title.id); } });
  const workCell = (work: Work): Found => ({ id: `found-${work.kind}-${work.id}`, label: work.name, line: work.line, icon: icons[work.kind], fit: 'row', shape: work.kind === 'album' ? 'square' : 'poster', art: work.art, run: () => { hide(); core.openWork(work.kind, work.id); } });
  const friendsCell = (): Found => ({ ...cell('for-you', { value: 'friends', label: 'Friends', icon: 'friends', many: people.length }), here: core.at.page === 'friends', run: () => { hide(); core.go({ page: 'friends' }); } });
  const person = (name: string): Found => { const { face, match, you } = someone(name); return { id: `person-${name}`, label: name, line: you ? 'You' : `${match}% alike`, icon: 'user', fit: 'row', shape: 'circle', art: face.art, run: () => { hide(); core.go({ page: 'profile', id: name }); } }; };
  /** by hand: more than anyone scrolls through before typing */
  const MOST = 40;
  const nameOf = (inside: Inside) => (oneOf(inside)?.name ?? (isList(inside) ? lists[inside].label : types.find(({ value }) => value === inside)!.label));
  /** Nothing before anything is typed. In a list, all of that list, or what of it has that name. */
  const found = $derived.by((): Found[] => {
    const text = core.query.trim().toLowerCase();
    const has = (name: string) => name.toLowerCase().split(' ').some((word) => word.startsWith(text)) || name.toLowerCase().startsWith(text);
    const one = within && oneOf(within);
    if (one) {
      const roles = pool.roles.map(({ id }) => id), made = one.what === 'studio' ? houseOf(one.name).titles.map(({ id }) => id) : roles;
      return pool.screen.filter(({ id, name, genres }) => has(name) && (one.what === 'genre' ? genres.includes(one.name) : made.includes(id))).slice(0, MOST).map(titleCell);
    }
    if (within && !isList(within)) {
      // The page of all of it first, then what is in the library, and with a word also what isn't.
      const type = types.find(({ value }) => value === within)!, kind = type.value;
      const own = isKind(kind) ? works[kind].filter(({ id, name }) => has(name) && (text || isHere(kind, id))).map(workCell) : pool.screen.filter((one) => one.kind === kind && has(one.name) && (text || isHere('screen', one.id))).map(titleCell);
      return [...(text ? [] : [{ ...cell('discover', type), label: `All ${type.label.toLowerCase()}` }]), ...own.slice(0, MOST)];
    }
    if (within) { const list = lists[within]; return list.all.filter(({ label }) => has(label)).map((one) => cell(list.page, one)); }
    if (!text) return [];
    return [
      ...(has(home.label) ? [cell('for-you', home)] : []), ...(has(next.label) ? [cell('guide', next)] : []),
      ...(core.take !== 4 && has('Friends') ? [friendsCell()] : []), ...[YOU, ...people].filter(has).map(person),
      ...types.filter(({ label }) => has(label)).map((one) => cell('discover', one)),
      ...names.filter((list) => has(lists[list].label)).map(into),
      ...names.flatMap((list) => lists[list].all.filter(({ label }) => has(label)).slice(0, 2).map((one) => cell(lists[list].page, one))),
      ...pool.screen.filter(({ name }) => has(name)).slice(0, 7).map(titleCell),
      ...(Object.keys(works) as Kind[]).flatMap((kind) => works[kind].filter(({ name }) => has(name)).slice(0, 3)).map(workCell),
    ];
  });
  let input = $state<HTMLInputElement>(), button = $state<HTMLElement>();
  const show = async (inside = core.inside, all = false) => { core.searching = true; within = inside; listed = all; core.hub = false; cursor = 0; await tick(); if (matchMedia('(pointer: fine)').matches) input?.focus({ preventScroll: true }); };
  core.find = (list) => void show(list, true);
  const up = () => { if (!within) return; cursor = 0; within = undefined; core.query = ''; };
  const hide = () => { core.searching = false; core.query = ''; within = undefined; input?.blur(); };
  // Wherever it closes from, the next time it begins at the start.
  $effect(() => { if (!core.searching) within = undefined; });
  const pick = (tile: Found | undefined) => tile?.run();
  const keys = (event: KeyboardEvent) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (by && found.length) { event.preventDefault(); cursor = (cursor + by + found.length) % found.length; }
    else if (event.key === 'Enter') pick(found[Math.min(cursor, found.length - 1)]);
    else if (event.key === 'Backspace' && within && !core.query) { event.preventDefault(); up(); }
    else if (event.key === 'Escape') { event.stopPropagation(); if (within && listed) return up(); hide(); button?.focus({ preventScroll: true }); }
  };
</script>

<svelte:window onkeydown={(event) => { if (event.key === '/' && !(event.target as Element).closest?.('input')) { event.preventDefault(); void show(); } }} />

{#snippet aside(taken: boolean, into: HTMLElement | undefined)}<Ways {taken} {into} />{/snippet}

{#snippet tools()}<Sorts />{/snippet}

<Search tools={core.isLibrary ? tools : undefined} aside={core.ways.length ? aside : undefined} open={core.searching} label="Search and go" about="Places and titles" hint="Search" icon="find" said={!core.searching && core.says && core.here ? [core.here, core.narrowed].filter(Boolean).join(', ') : undefined} query={core.query} small={(screen.phone || (core.says && !core.here)) && 'beside'} {room} before={core.before} onreturn={core.back} path={within ? [{ id: within, name: nameOf(within) }] : []}
  list={core.searching && ((within && listed) || core.query.trim()) ? found : undefined} view={within ?? 'found'} active={found.length ? found[Math.min(cursor, found.length - 1)]!.id : undefined} bind:input bind:element={button}
  onopen={() => void show()} onclose={hide} ontype={(text) => { core.query = text; cursor = 0; }} onback={up} onkeydown={keys}>
  {#snippet children(list, now)}<Tiles tiles={list} {now} lit={Math.min(cursor, list.length - 1)} empty="Nothing called that" onpick={pick} onpoint={(at) => (cursor = at)} />{/snippet}
</Search>
