<!-- The menu: its button says where you are, and turns into the way to every place. What is about all types is a line of icons on top, and each type has a picture of what is in it. -->
<script lang="ts">
  import { Button, Cell, Divider, Fold, Stack, Tiles, type TileContent } from 'coastal';
  import type { Place } from '../places';
  import { shownOf } from '../titles';
  import { worldSays } from '#lib/worlds/model.js';
  import { useBar, type WorldTile } from './bar.svelte';
  import { page } from '$app/state';
  let { back = true, taken, into }: {
    /** The way back stands beside it, once there is one. */
    back?: boolean;
    /** The search takes it in, and with which glass. */
    taken?: boolean;
    into?: HTMLElement;
  } = $props();
  const bar = useBar();
  const above = $derived(bar.places.filter(({ type }) => !type)), types = $derived(bar.places.filter(({ type }) => type));
  $effect(() => { if (bar.paged) void bar.count(); });
  const tile = ({ id, name, icon, type, href }: Place): TileContent & { to: string } => {
    const { total, item } = bar.counts[type!] ?? {}, shown = item && shownOf(item), many = total?.toLocaleString('en-GB');
    return { id: `place-${id}`, label: name, icon, line: many, says: many ? `${name}, ${many}` : name, fit: 'row', art: shown?.wide || shown?.tall || undefined, shape: 'behind', fades: true, inline: true, here: bar.here?.id === id, to: href };
  };
  /** The menu is a short way to the largest ones. The search finds all of them. */
  const MOST = 4;
  const world = ({ id, name, item, ...of }: WorldTile): TileContent & { to: string } => {
    const shown = item && shownOf(item), to = `/worlds/${id}`, line = worldSays(of);
    return { id: `world-${id}`, label: name, icon: 'orbit', line, says: `${name}, ${line}`, fit: 'row', art: shown?.wide || shown?.tall || undefined, shape: 'behind', fades: true, inline: true, here: page.url.pathname === to, to };
  };
</script>

<!-- Over a picture a tint is hard to see, so the one you are in has a badge, like on a card. -->
{#snippet current({ here }: TileContent)}{#if here}<Button bare size="small" material="glass" icon="check" label="You are here" />{/if}{/snippet}

<Fold icon={bar.world ? 'orbit' : bar.stands?.icon ?? 'menu'} label="Pages" says={bar.world?.name ?? bar.stands?.name} logo={bar.world?.logo} bind:open={bar.paged} before={back ? bar.before : undefined} onreturn={bar.return} {taken} {into}>{#snippet children(leave)}<Stack gap="tight">
  <Cell label="Pages" only>
    {#each above as { id, name, icon, href } (id)}<Button bare material="none" {icon} label={name} pressed={bar.here?.id === id} onclick={() => { leave(); void bar.go(href); }} />{/each}
  </Cell>
  {#if types.length}
    <Divider />
    <Tiles tiles={types.map(tile)} now empty="" onpick={({ to }) => { leave(); void bar.go(to); }} end={current} />
  {/if}
  {#if bar.worlds.length}
    <Divider />
    <Tiles tiles={bar.worlds.slice(0, MOST).map(world)} now empty="" onpick={({ to }) => { leave(); void bar.go(to); }} end={current} />
  {/if}
</Stack>{/snippet}</Fold>
