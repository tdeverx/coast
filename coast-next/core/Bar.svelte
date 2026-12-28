<!-- What always stands at the top left, in this order: back where there is a way back, the menu and the search. What the page can be set to is at the foot. One opening takes in the others. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { Button, Cell, Divider, Fold, Search, Stack, Swap, Tiles, screen, type IconName, type TileContent } from '../../coastal';
  import * as pool from '../row-styles/pool';
  import { useCore } from './core.svelte';
  import { parts, all as everything, genres, type Type } from './library';
  import { isHere } from './here';
  import { works, type Kind } from './media';
  import { pages, type PageId } from './pages';
  let { room }: { room?: number } = $props();
  const core = useCore();
  /** Which list of the menu is open. */
  let within = $state<'discover' | 'library' | 'genres'>(), cursor = $state(0);
  $effect.pre(() => { if (core.menu) within = undefined; });
  const back = () => { within = undefined; };
  const all = Object.entries(pages) as [PageId, (typeof pages)[PageId]][]; const own = all.filter(([, page]) => page.menu === 'own');
  const go = (page: PageId, leave: () => void) => { leave(); core.go({ page }); };
  /** One line of a list in the menu. All three lists are made of these. */
  type Line = { value: string; label: string; icon: IconName; /** How many there are. Not said of what nobody has. */ many?: number; art?: string };
  const isKind = (value: string): value is Kind => value in works;
  const typesOf = (here: boolean): Line[] => parts.map(({ value, label, icon }) => {
    const arts = isKind(value) ? works[value].filter(({ id }) => isHere(value, id) === here).map(({ wide, art }) => wide ?? art) : pool.screen.filter(({ id, kind }) => kind === value && isHere('screen', id) === here).map(({ wide }) => wide ?? undefined);
    return { value, label, icon, many: here ? arts.length : undefined, art: arts.find(Boolean) };
  });
  const shelf = (value: Type, page: PageId = 'suggestions') => core.go({ page, id: value });
  /** Which of them someone is at. */
  const nowIn = (list: keyof typeof lists) => (list === 'genres' ? core.at.page === 'genre' ? core.at.id ?? 'Fantasy' : undefined : list === 'discover' ? core.at.page === 'discover' ? core.kindNow : undefined : core.isLibrary ? core.asked.part : core.at.page === 'suggestions' ? core.kindNow : undefined);
  /** The same for each genre, the largest first. */
  const kinds = genres.map((name, at) => { const own = everything.filter(({ genres }) => genres.includes(at)); return { value: name, label: name, icon: 'layers' as const, many: own.length, art: pool.screen.find((one) => one.wide && one.genres[0] === name)?.wide ?? undefined }; }).filter(({ many }) => many > 2).sort((one, other) => other.many - one.many);
  const lists: Record<'discover' | 'library' | 'genres', Line[]> = { discover: typesOf(false), library: typesOf(true), genres: kinds };
  const icons = { book: 'book', comic: 'comic', album: 'music', game: 'gamepad' } as const;

  type Found = TileContent & { run: () => void };
  const found = $derived.by((): Found[] => {
    const text = core.query.trim().toLowerCase();
    if (!text) return [];
    const has = (name: string) => name.toLowerCase().split(' ').some((word) => word.startsWith(text)) || name.toLowerCase().startsWith(text);
    return [
      ...all.filter(([, page]) => page.menu === 'own' && has(page.name)).slice(0, 2).map(([id, { name, icon }]): Found => ({ id: `page-${id}`, label: name, icon, fit: 'line', run: () => core.go({ page: id }) })),
      ...parts.filter(({ label }) => has(label)).map(({ value, label, icon }): Found => ({ id: `shelf-${value}`, label, icon, fit: 'line', run: () => shelf(value) })),
      ...kinds.filter(({ label }) => has(label)).slice(0, 2).map(({ label: name }): Found => ({ id: `genre-${name}`, label: name, icon: 'layers', fit: 'line', run: () => core.go({ page: 'genre', id: name }) })),
      ...pool.screen.filter(({ name }) => has(name)).slice(0, 7).map((title): Found => ({ id: `found-${title.id}`, label: title.name, line: pool.factsOf(title), icon: 'film', fit: 'row', shape: 'poster', art: title.tall ?? undefined, run: () => core.open(title.id) })),
      ...(Object.keys(works) as Kind[]).flatMap((kind) => works[kind].filter(({ name }) => has(name)).slice(0, 3)).map((work): Found => ({ id: `found-${work.kind}-${work.id}`, label: work.name, line: work.line, icon: icons[work.kind], fit: 'row', shape: work.kind === 'album' ? 'square' : 'poster', art: work.art, run: () => core.openWork(work.kind, work.id) })),
    ];
  });
  let input = $state<HTMLInputElement>(), button = $state<HTMLElement>();
  const show = async () => { core.searching = true; core.hub = false; cursor = 0; await tick(); if (matchMedia('(pointer: fine)').matches) input?.focus({ preventScroll: true }); };
  const hide = () => { core.searching = false; core.query = ''; input?.blur(); };
  const pick = (tile: Found | undefined) => { if (tile) { hide(); tile.run(); } };
  const keys = (event: KeyboardEvent) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (by && found.length) { event.preventDefault(); cursor = (cursor + by + found.length) % found.length; }
    else if (event.key === 'Enter') pick(found[Math.min(cursor, found.length - 1)]);
    else if (event.key === 'Escape') { event.stopPropagation(); hide(); button?.focus({ preventScroll: true }); }
  };
</script>

<svelte:window onkeydown={(event) => { if (event.key === '/' && !(event.target as Element).closest?.('input')) { event.preventDefault(); void show(); } }} />

{#snippet menu(taken: boolean, into: HTMLElement | undefined)}
  <Fold icon={core.isOne ? 'menu' : core.page.icon} label="Pages" says={core.here} bind:open={core.menu} before={core.before} onreturn={core.back} onback={within ? back : undefined} {taken} {into}>{#snippet children(leave)}
    <Swap id={within ?? 'all'} what={within ?? ('all' as const)}>{#snippet children(inside)}<Stack gap="tight">
      {#if inside !== 'all'}
        <Cell icon="left" label={inside === 'genres' ? 'Genres' : pages[inside].name} onclick={back} />
        <Tiles tiles={lists[inside].map(({ value, label, icon, many, art }) => ({ id: `menu-${inside}-${value}`, value, label, icon, line: many === undefined ? undefined : String(many), fit: 'row' as const, art, shape: 'behind' as const, fades: true, inline: true, here: value === nowIn(inside) }))} now empty="" onpick={({ value }) => { leave(); if (inside === 'genres') core.go({ page: 'genre', id: value }); else shelf(value as Type, inside === 'library' ? 'suggestions' : 'discover'); }} />
      {:else}
        {#each own as [id, { name, icon }] (id)}<Cell {icon} label={name} pressed={core.at.page === id || core.at.page === 'guide'} onclick={() => go(id, leave)} />{/each}
        <Divider />
{#each ['discover', 'library', 'genres'] as const as list (list)}<Cell icon={list === 'genres' ? 'layers' : list} label={list === 'genres' ? 'Genres' : pages[list].name} value={lists[list].find(({ value }) => value === nowIn(list))?.label} opens onclick={() => (within = list)} />{/each}
      {/if}
    </Stack>{/snippet}</Swap>
  {/snippet}</Fold>
{/snippet}

<Search open={core.searching} label="Search" about="Pages and titles" hint="Search" query={core.query} small={screen.phone && 'beside'} {room} over={core.menu}
  list={core.query.trim() ? found : undefined} view="found" active={found.length ? found[Math.min(cursor, found.length - 1)]!.id : undefined} bind:input bind:element={button}
  onopen={show} onclose={hide} ontype={(text) => { core.query = text; cursor = 0; }} onback={hide} onkeydown={keys} start={menu}>
  {#snippet children(list, now)}<Tiles tiles={list} {now} lit={Math.min(cursor, list.length - 1)} empty="Nothing called that" onpick={pick} onpoint={(at) => (cursor = at)} />{/snippet}
</Search>
