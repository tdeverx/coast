<!-- What always stands at the top left, in this order: back where there is a way back, the menu, the search and the filter. One opening takes in the others. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { Button, Cell, Divider, Fold, Search, Stack, Swap, Tiles, screen, type TileContent } from '../../coastal';
  import { chosen, type Setting } from '../../src/next/narrow';
  import * as pool from '../row-styles/pool';
  import { useCore } from './core.svelte';
  import { pages, type PageId } from './pages';
  let { room }: { room?: number } = $props();
  const core = useCore();
  let library = $state(false), setting = $state<string>(), cursor = $state(0);
  $effect.pre(() => { if (core.menu) library = false; });
  $effect.pre(() => { if (core.filter) setting = undefined; });
  const all = Object.entries(pages) as [PageId, (typeof pages)[PageId]][], of = (menu: string) => all.filter(([, page]) => page.menu === menu);
  const one = $derived(core.narrow.find(({ key }) => key === setting));
  const go = (page: PageId, leave: () => void) => { leave(); core.go({ page }); };
  const counts: Partial<Record<PageId, { many: number; art?: string }>> = { movies: { many: pool.movies.length, art: pool.movies.find(({ wide }) => wide)?.wide ?? undefined }, shows: { many: pool.shows.length, art: pool.shows.find(({ wide }) => wide)?.wide ?? undefined } };

  type Found = TileContent & { run: () => void };
  const found = $derived.by((): Found[] => {
    const text = core.query.trim().toLowerCase();
    if (!text) return [];
    const has = (name: string) => name.toLowerCase().split(' ').some((word) => word.startsWith(text)) || name.toLowerCase().startsWith(text);
    return [
      ...all.filter(([, page]) => page.menu && has(page.name)).slice(0, 2).map(([id, { name, icon }]): Found => ({ id: `page-${id}`, label: name, icon, fit: 'line', run: () => core.go({ page: id }) })),
      ...pool.screen.filter(({ name }) => has(name)).slice(0, 7).map((title): Found => ({ id: `found-${title.id}`, label: title.name, line: pool.factsOf(title), icon: 'film', fit: 'row', shape: 'poster', art: title.tall ?? undefined, run: () => core.open(title.id) })),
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
  <Fold icon={core.at.title ? 'menu' : core.page.icon} label="Pages" says={core.here} bind:open={core.menu} before={core.before} onreturn={core.back} onback={library ? () => (library = false) : undefined} taken={taken || (screen.phone && core.filter)} {into}>{#snippet children(leave)}
    <Swap id={library ? 'library' : 'all'} what={{ library }}>{#snippet children({ library: inside }: { library: boolean })}<Stack gap="tight">
      {#if inside}
        <Cell icon="left" label="Library" onclick={() => (library = false)} />
        <Tiles tiles={of('library').map(([id, { name, icon }]) => ({ id: `menu-${id}`, to: id, label: name, icon, line: String(counts[id]?.many ?? ''), fit: 'row' as const, art: counts[id]?.art, shape: 'behind' as const, fades: true, inline: true, here: core.at.page === id }))} now empty="" onpick={({ to }) => go(to, leave)} />
      {:else}
        <Cell label="Pages" only>{#each of('core') as [id, { name, icon }] (id)}<Button bare material="none" {icon} label={name} pressed={core.at.page === id} onclick={() => go(id, leave)} />{/each}</Cell>
        <Divider />
        {#each of('line') as [id, { name, icon }] (id)}<Cell {icon} label={name} pressed={core.at.page === id} onclick={() => go(id, leave)} />{/each}
        <Cell icon="library" label="Library" value={core.isLibrary ? core.page.name : undefined} opens onclick={() => (library = true)} />
      {/if}
    </Stack>{/snippet}</Swap>
  {/snippet}</Fold>
{/snippet}

{#snippet filter(taken: boolean, into: HTMLElement | undefined)}
  <Fold icon="sliders" label="Filter" says={core.words && !screen.phone ? core.words.charAt(0).toUpperCase() + core.words.slice(1) : undefined} pressed={core.set} bind:open={core.filter} onback={one ? () => (setting = undefined) : undefined} taken={taken || core.menu || !core.narrow.length} {into}>{#snippet children()}
    <Swap id={one?.key ?? 'all'} what={{ one }}>{#snippet children({ one }: { one?: Setting })}<Stack gap="tight">
      {#if one}
        <Cell icon="left" label={one.label} onclick={() => (setting = undefined)} />
        {#each one.choices as { value, label } (value)}<Cell {label} pressed={one.value === value} onclick={() => { one.set(value); setting = undefined; }} />{/each}
      {:else}
        {#each core.narrow as setting_ (setting_.key)}<Cell icon={setting_.icon} label={setting_.label} value={chosen(setting_).label} opens onclick={() => (setting = setting_.key)} />{/each}
        {#if core.set}<Divider /><Cell icon="refresh" label="Back to normal" onclick={() => core.clear()} />{/if}
      {/if}
    </Stack>{/snippet}</Swap>
  {/snippet}</Fold>
{/snippet}

<Search open={core.searching} label="Search" about="Pages and titles" hint="Search" query={core.query} small={screen.phone && 'beside'} {room} over={core.menu || (screen.phone && core.filter && 'after')}
  list={core.query.trim() ? found : undefined} view="found" active={found.length ? found[Math.min(cursor, found.length - 1)]!.id : undefined} bind:input bind:element={button}
  onopen={show} onclose={hide} ontype={(text) => { core.query = text; cursor = 0; }} onback={hide} onkeydown={keys} start={menu} after={filter}>
  {#snippet children(list, now)}<Tiles tiles={list} {now} lit={Math.min(cursor, list.length - 1)} empty="Nothing called that" onpick={pick} onpoint={(at) => (cursor = at)} />{/snippet}
</Search>
