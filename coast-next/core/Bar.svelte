<!-- What always stands at the top left, in this order: back where there is a way back, the menu and the search. What the page can be set to is at the foot. One opening takes in the others. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { Button, Cell, Divider, Fold, Search, Stack, Swap, Tiles, screen, type TileContent } from '../../coastal';
  import * as pool from '../row-styles/pool';
  import { useCore } from './core.svelte';
  import { parts, all as everything, entryOf, type Type } from './library';
  import { works, type Kind } from './media';
  import { pages, type PageId } from './pages';
  let { room }: { room?: number } = $props();
  const core = useCore();
  let library = $state(false), cursor = $state(0);
  $effect.pre(() => { if (core.menu) { library = false; } });
  const back = () => { library = false; };
  const all = Object.entries(pages) as [PageId, (typeof pages)[PageId]][], of = (menu: string) => all.filter(([, page]) => page.menu === menu);
  const go = (page: PageId, leave: () => void) => { leave(); core.go({ page }); };
  /** How many there are of each, and a picture of one. */
  const shelves = parts.map(({ value, label, icon }) => { const own = value ? everything.filter(({ kind }) => kind === value) : everything, entry = own.map(({ id }) => entryOf(id, '')).find((one) => 'work' in one || ('title' in one && one.title.wide)); return { value, label, icon, many: own.length, art: entry && ('work' in entry ? entry.work.wide ?? entry.work.art : 'title' in entry ? entry.title.wide ?? undefined : undefined) }; });
  const shelf = (value: Type) => (value ? core.go({ page: 'for-you', id: value }) : core.library());
  const icons = { book: 'book', comic: 'comic', album: 'music', game: 'gamepad' } as const;

  type Found = TileContent & { run: () => void };
  const found = $derived.by((): Found[] => {
    const text = core.query.trim().toLowerCase();
    if (!text) return [];
    const has = (name: string) => name.toLowerCase().split(' ').some((word) => word.startsWith(text)) || name.toLowerCase().startsWith(text);
    return [
      ...all.filter(([, page]) => page.menu && has(page.name)).slice(0, 2).map(([id, { name, icon }]): Found => ({ id: `page-${id}`, label: name, icon, fit: 'line', run: () => core.go({ page: id }) })),
      ...shelves.filter(({ value, label }) => value && has(label)).map(({ value, label, icon }): Found => ({ id: `shelf-${value}`, label, icon, fit: 'line', run: () => shelf(value) })),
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
  <Fold icon={core.isOne ? 'menu' : core.page.icon} label="Pages" says={core.here} bind:open={core.menu} before={core.before} onreturn={core.back} onback={library ? back : undefined} {taken} {into}>{#snippet children(leave)}
    <Swap id={library ? 'library' : 'all'} what={library}>{#snippet children(inside)}<Stack gap="tight">
      {#if inside}
        <Cell icon="left" label="Library" onclick={back} />
        <Tiles tiles={shelves.map(({ value, label, icon, many, art }) => ({ id: `menu-${value}`, value, label, icon, line: String(many), fit: 'row' as const, art, shape: 'behind' as const, fades: true, inline: true, here: value ? core.kindNow === value || core.asked.part === value : core.isLibrary && !core.asked.part }))} now empty="" onpick={({ value }) => { leave(); shelf(value); }} />
      {:else}
        <Cell label="Pages" only>{#each of('core') as [id, { name, icon }] (id)}<Button bare material="none" {icon} label={name} pressed={core.at.page === id} onclick={() => go(id, leave)} />{/each}</Cell>
        <Divider />
        {#each of('line') as [id, { name, icon }] (id)}<Cell {icon} label={name} pressed={core.at.page === id} onclick={() => go(id, leave)} />{/each}
        <Cell icon="library" label="Library" value={core.isLibrary || core.kindNow ? parts.find(({ value }) => value === (core.kindNow || core.asked.part))?.label : undefined} opens onclick={() => (library = true)} />
      {/if}
    </Stack>{/snippet}</Swap>
  {/snippet}</Fold>
{/snippet}

<Search open={core.searching} label="Search" about="Pages and titles" hint="Search" query={core.query} small={screen.phone && 'beside'} {room} over={core.menu}
  list={core.query.trim() ? found : undefined} view="found" active={found.length ? found[Math.min(cursor, found.length - 1)]!.id : undefined} bind:input bind:element={button}
  onopen={show} onclose={hide} ontype={(text) => { core.query = text; cursor = 0; }} onback={hide} onkeydown={keys} start={menu}>
  {#snippet children(list, now)}<Tiles tiles={list} {now} lit={Math.min(cursor, list.length - 1)} empty="Nothing called that" onpick={pick} onpoint={(at) => (cursor = at)} />{/snippet}
</Search>
