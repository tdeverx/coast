<!-- The top left as it is on every page of Coast: back, the menu, and the search, which here finds every setting too. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { Button, Cell, Divider, Fold, Search, Stack, Tiles, screen, type TileContent } from '../../coastal';
  import { connected } from '../settings/services';
  import { server } from '../settings/server';
  import type { Stage } from './stage.svelte';
  import { rooms } from './things.svelte';
  let { stage, room }: { stage: Stage; room?: number } = $props();
  let cursor = $state(0), input = $state<HTMLInputElement>(), button = $state<HTMLElement>();
  type Found = TileContent & { to: string };
  const every = [...server.flatMap(({ groups }) => groups).flatMap(({ id, settings }) => settings.map((setting) => ({ group: id, setting }))), ...connected.flatMap(({ id, groups }) => groups.flatMap(({ settings }) => settings.map((setting) => ({ group: `service/${id}`, setting }))))];
  const found = $derived.by((): Found[] => {
    const text = stage.query.trim().toLowerCase();
    if (!text) return [];
    const has = (words: string) => ` ${words.toLowerCase()}`.includes(` ${text}`);
    const things = stage.all.filter(({ name, id }) => has(name) && !id.startsWith('stream')).slice(0, 6).map(({ id, name, icon, art, says, shape }): Found => ({ id: `found-${id}`, to: id, label: name, line: says, icon, fit: 'row', art, shape: shape === 'circle' ? 'circle' : undefined }));
    const settings = every.filter(({ setting }) => has(`${setting.label} ${setting.also}`)).slice(0, 6).flatMap(({ group, setting }): Found[] => { const one = stage.all.find(({ id, of }) => id === group || of?.includes(group)); return one ? [{ id: `set-${setting.id}`, to: one.id, label: setting.label, line: one.name, icon: setting.icon, fit: 'row' }] : []; });
    return [...things, ...settings];
  });
  const lit = $derived(Math.min(cursor, found.length - 1));
  const show = () => { stage.searching = true; stage.hub.open = false; cursor = 0; if (matchMedia('(pointer: fine)').matches) void tick().then(() => input?.focus({ preventScroll: true })); };
  const hide = () => { stage.searching = false; stage.query = ''; input?.blur(); };
  const pick = (tile?: Found) => { if (!tile) return; hide(); if (stage.deep) stage.page([]); if (stage.trail[0] !== tile.to) stage.open(tile.to); };
  const onkeydown = (event: KeyboardEvent) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (by && found.length) { event.preventDefault(); cursor = (lit + by + found.length) % found.length; }
    else if (event.key === 'Enter') pick(found[lit]);
    else if (event.key === 'Escape') { event.stopPropagation(); hide(); button?.focus({ preventScroll: true }); }
  };
  /** Way 6 has no page, so whoever is there is still on For You. */
  const here = $derived(stage.at.n === 6 && !stage.deep ? 'For You' : 'Backstage'), before = $derived(stage.deep ? 'Backstage' : undefined);
</script>

{#snippet menu(taken: boolean, into: HTMLElement | undefined)}
  <Fold icon={here === 'For You' ? 'home' : 'server'} label="Pages" says={here} bind:open={stage.menu} {before} onreturn={() => stage.page([])} {taken} {into}>{#snippet children(leave)}<Stack gap="tight">
    <Cell label="Pages" only><Button bare material="none" icon="home" label="For You" pressed={here === 'For You'} /><Button bare material="none" icon="bookmark" label="Later" /><Button bare material="none" icon="calendar" label="Calendar" /></Cell>
    <Divider />
    <Cell icon="list" label="Lists" disabled /><Cell icon="layers" label="Genres" disabled /><Cell icon="library" label="Library" disabled opens />
    <Divider />
    {#if stage.at.n === 6 || !stage.at.n}<Cell icon="server" label="Backstage" pressed={!stage.at.n} onclick={() => { leave(); if (stage.at.n) stage.trail = ['backstage']; }} />
    {:else}{#each rooms as { id, name, icon } (id)}<Cell {icon} label={name} pressed={(stage.at.n === 2 ? stage.at.room : undefined) === id} onclick={() => { leave(); stage.jump(id); }} />{/each}{/if}
  </Stack>{/snippet}</Fold>
{/snippet}

<Search open={stage.searching} label="Search" about="Pages, people and settings" hint="Search" query={stage.query} small={screen.phone && 'beside'} {room} over={stage.menu}
  list={stage.query.trim() ? found : undefined} view="found" active={found[lit]?.id} bind:input bind:element={button}
  onopen={show} onclose={hide} ontype={(text) => { stage.query = text; cursor = 0; }} onback={hide} {onkeydown} start={menu}>
  {#snippet children(list, now)}<Tiles tiles={list} {now} {lit} empty="Nothing called that" onpick={pick} onpoint={(at) => (cursor = at)} />{/snippet}
</Search>
