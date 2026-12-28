<!-- The menu: its button says where you are, and turns into the way to every place. The few that are always there are a line of icons on top, every other place is a line, and the library and the worlds are each a step in, where everything has a picture of what is in it. -->
<script lang="ts">
  import { Button, Cell, Divider, Fold, Stack, Swap, Tiles, type TileContent } from 'coastal';
  import type { Place } from '../places';
  import { shownOf } from '../titles';
  import { worldSays } from '#lib/worlds/model.js';
  import { useHub } from '../hub/hub.svelte';
  import { useBar, type WorldTile } from './bar.svelte';
  import { page } from '$app/state';
  let { back = true, taken, into }: {
    /** The way back stands beside it, once there is one. */
    back?: boolean;
    /** The search takes it in, and with which glass. */
    taken?: boolean;
    into?: HTMLElement;
  } = $props();
  const bar = useBar(), hub = useHub();
  const core = $derived(bar.places.filter(({ core }) => core)), lines = $derived(bar.places.filter(({ core, type }) => !core && !type)), types = $derived(bar.places.filter(({ type }) => type));
  /** The step in. With one type there is nothing to step into for the library. */
  let inside = $state<'library' | 'worlds'>();
  const up = () => { inside = undefined; };
  $effect.pre(() => { if (bar.paged) inside = undefined; });
  $effect(() => { if (bar.paged) void bar.count(); });
  const tile = ({ id, name, icon, type, href }: Place): TileContent & { to: string } => {
    const { total, item } = bar.counts[type!] ?? {}, shown = item && shownOf(item), many = total?.toLocaleString('en-GB');
    return { id: `place-${id}`, label: name, icon, line: many, says: many ? `${name}, ${many}` : name, fit: 'row', art: shown?.wide || shown?.tall || undefined, shape: 'behind', fades: true, inline: true, here: bar.here?.id === id, to: href };
  };
  const world = ({ id, name, item, ...of }: WorldTile): TileContent & { to: string } => {
    const shown = item && shownOf(item), to = `/worlds/${id}`, line = worldSays(of);
    return { id: `world-${id}`, label: name, icon: 'orbit', line, says: `${name}, ${line}`, fit: 'row', art: shown?.wide || shown?.tall || undefined, shape: 'behind', fades: true, inline: true, here: page.url.pathname === to, to };
  };
</script>

<!-- Over a picture a tint is hard to see, so the one you are in has a badge, like on a card. -->
{#snippet current({ here }: TileContent)}{#if here}<Button bare size="small" material="glass" icon="check" label="You are here" />{/if}{/snippet}

{#snippet social(leave: () => void)}{#if hub.may().social}<Button bare material="none" icon="friends" label="Social" onclick={() => { leave(); hub.meet(); }} />{/if}{/snippet}
{#snippet tiles(all: (TileContent & { to: string })[], leave: () => void)}<Tiles tiles={all} now empty="" onpick={({ to }) => { leave(); void bar.go(to); }} end={current} />{/snippet}

<Fold icon={bar.world ? 'orbit' : bar.stands?.icon ?? 'menu'} label="Pages" says={bar.world?.name ?? bar.stands?.name} logo={bar.world?.logo} bind:open={bar.paged} before={back ? bar.before : undefined} onreturn={bar.return} onback={inside && up} {taken} {into}>{#snippet children(leave)}<Swap id={inside ?? 'all'} what={{ inside }}>{#snippet children({ inside: one }: { inside?: 'library' | 'worlds' })}<Stack gap="tight">
  {#if one}
    <Cell icon="left" label={one === 'library' ? 'Library' : 'Worlds'} onclick={up} />
    {@render tiles(one === 'library' ? types.map(tile) : bar.worlds.map(world), leave)}
  {:else}
    <Cell label="Pages" only>
      {#each core as { id, name, icon, href } (id)}
        <!-- Social opens in the sidebar until it has a page. -->
        {#if id === 'calendar'}{@render social(leave)}{/if}
        <Button bare material="none" {icon} label={name} pressed={bar.here?.id === id} onclick={() => { leave(); void bar.go(href); }} />
      {/each}
      {#if !core.some(({ id }) => id === 'calendar')}{@render social(leave)}{/if}
    </Cell>
    <Divider />
    {#each lines as { id, name, icon, href } (id)}<Cell {icon} label={name} pressed={bar.here?.id === id} onclick={() => { leave(); void bar.go(href); }} />{/each}
    {#if types.length > 1}<Cell icon="library" label="Library" value={bar.here?.type && bar.here.name} opens onclick={() => (inside = 'library')} />{:else if types.length}{@render tiles(types.map(tile), leave)}{/if}
    {#if bar.worlds.length}<Cell icon="orbit" label="Worlds" value={bar.world?.name} opens onclick={() => (inside = 'worlds')} />{/if}
  {/if}
</Stack>{/snippet}</Swap>{/snippet}</Fold>
