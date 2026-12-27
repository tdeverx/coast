<!-- The menu: its button says where you are, and turns into the way to every place. What is about all types is a line of icons on top, and each type has a picture of what is in it. -->
<script lang="ts">
  import { Button, Cell, Divider, Fold, Stack, Tiles, type TileContent } from 'coastal';
  import type { Place } from '../places';
  import { shownOf } from '../titles';
  import { useBar } from './bar.svelte';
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
</script>

<!-- Over a picture a tint is hard to see, so the one you are in has a badge, like on a card. -->
{#snippet current({ here }: TileContent)}{#if here}<Button bare size="small" material="glass" icon="check" label="You are here" />{/if}{/snippet}

<Fold icon={bar.stands?.icon ?? 'menu'} label="Pages" says={bar.stands?.name} bind:open={bar.paged} before={back ? bar.before : undefined} onreturn={bar.return} {taken} {into}>{#snippet children(leave)}<Stack gap="tight">
  <Cell label="Pages" only>
    {#each above as { id, name, icon, href } (id)}<Button bare material="none" {icon} label={name} pressed={bar.here?.id === id} onclick={() => { leave(); void bar.go(href); }} />{/each}
  </Cell>
  {#if types.length}
    <Divider />
    <Tiles tiles={types.map(tile)} now empty="" onpick={({ to }) => { leave(); void bar.go(to); }} end={current} />
  {/if}
</Stack>{/snippet}</Fold>
