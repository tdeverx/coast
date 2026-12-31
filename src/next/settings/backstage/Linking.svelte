<!-- Two shows that belong together, linked by hand: the one they are a season of, and the one that is that season. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Cell, Cells, Field, Picker, Stack } from 'coastal';
  import type { SplitChoice, SplitSeason, SplitShow } from '#lib/server/split-shows.server.js';
  import { message } from '#lib/ui/client.js';
  import { shownAs } from './splits';
  import type { Splits } from './splits.svelte';
  type Side = 'root' | 'part';
  let { splits, show, season: number, ondone }: { splits: Splits; /** The show a season is missing from, and which. */ show?: string; season?: string; ondone: () => void } = $props();
  const loose = untrack(() => splits.loose.find((one) => one.showId === show && String(one.season) === number));
  let sides = $state.raw<Record<Side, SplitChoice | undefined>>({ root: loose && { id: loose.showId, title: loose.title, year: loose.year }, part: undefined });
  let words = $state({ root: '', part: '' }), found = $state.raw<Partial<Record<Side, SplitChoice[]>>>({}), looks = $state<Side>(), own = $state.raw<SplitSeason[]>([]);
  let season = $state(untrack(() => number) ?? ''), which = $state('1'), shown = $state<SplitShow['shown']>('both'), busy = $state(false), wrong = $state.raw<{ at: Side | 'how'; says: string }>();
  let last = 0;
  const look = async (side: Side) => {
    const text = words[side].trim(), turn = ++last;
    if (!text) { found = { ...found, [side]: undefined }; return; }
    looks = side; wrong = undefined;
    try { const items = await splits.find(text); if (turn === last) found = { ...found, [side]: items }; } catch (cause) { if (turn === last) wrong = { at: side, says: message(cause) }; } finally { if (turn === last) looks = undefined; }
  };
  const choose = async (side: Side, one: SplitChoice) => {
    sides = { ...sides, [side]: one }; found = { ...found, [side]: undefined }; wrong = undefined;
    if (side === 'root') return;
    own = []; which = '1';
    try { const all = await splits.seasons(one.id); if (sides.part?.id === one.id) { own = all; which = String(all[0]?.number ?? 1); } } catch (cause) { wrong = { at: side, says: message(cause) }; }
  };
  const told = (at: Side | 'how') => (wrong?.at === at ? { state: 'wrong' as const, message: wrong.says } : {});
  const again = (side: Side) => { sides = { ...sides, [side]: undefined }; };
  const add = async () => {
    const { root, part } = sides;
    if (!root || !part || busy) return;
    busy = true; wrong = undefined;
    try { await splits.add({ rootId: root.id, partId: part.id, partSeason: Number(which), shown, ...(season ? { season: Number(season) } : {}) }); ondone(); } catch (cause) { wrong = { at: 'how', says: message(cause) }; } finally { busy = false; }
  };
</script>

{#snippet side(which: Side, title: string)}{@const one = sides[which]}
  <Cells {title} disabled={busy} {...told(which)}>
    {#if one}<Cell icon="tv" label={one.title} line={one.year ? String(one.year) : undefined} value="Change" onclick={() => again(which)} />
    {:else}
      <Cell icon="search" label="Find" busy={looks === which}><Field kind="search" placeholder="Its name" bind:value={() => words[which], (text) => (words = { ...words, [which]: text })} ondone={() => void look(which)} /></Cell>
      {#each found[which] ?? [] as one (one.id)}<Cell icon="tv" label={one.title} line={one.year ? String(one.year) : undefined} disabled={one.id === sides[which === 'root' ? 'part' : 'root']?.id} onclick={() => void choose(which, one)} />
      {:else}{#if found[which]}<Cell icon="info" label="No show by that name" />{/if}{/each}
    {/if}
  </Cells>
{/snippet}

<Stack onsend={() => void add()}>
  {@render side('root', 'The show')}
  {@render side('part', 'The one that is a season of it')}
  {#if sides.root && sides.part}
    <Cells title="How" disabled={busy} {...told('how')}>
      {#if own.length > 1}<Picker icon="tv" label="Its own season" options={own.map(({ number, title }) => ({ value: String(number), label: title }))} bind:value={() => which, (to) => (which = String(to))} />{/if}
      <Cell icon="layers" label="Season"><Field kind="number" min={1} max={999} placeholder="By its date" bind:value={season} /></Cell>
      <Picker icon="eye" label="Shown" options={shownAs(sides.root.title)} bind:value={() => shown, (to) => (shown = to as SplitShow['shown'])} />
    </Cells>
  {/if}
  <Button tinted submit wide label="Link them" {busy} disabled={!sides.root || !sides.part} />
</Stack>
