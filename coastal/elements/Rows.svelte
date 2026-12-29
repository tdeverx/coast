<!--
  Notes under each other, each a row of glass on the picture of what it is about. A new one pulls away from its neighbour,
  one that is dealt with flows back into it and the rest close up. One that says something else changes in its place.
-->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import type { Snippet } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Group from '../materials/Group.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Swap from '../materials/Swap.svelte';
  import Note from './Note.svelte';
  import { called, reads, rowsAfter, type NoteContent, type Row } from './note';
  import Surface from './Surface.svelte';
  import Text from './Text.svelte';
  import Stack from '../layout/Stack.svelte';
  import { resized } from '../materials/resized';
  let { notes, label, named = false, under: below, lower }: {
    /** In the order they stand. Take one out and it leaves, hand over a new one with the same `id` and it changes. */
    notes: NoteContent[];
    /** What a screen reader calls them together. */
    label: string;
    /** Says the label over them, where everyone reads it, like the title of `Cells`. */
    named?: boolean;
    /** What stands under a note in its own row, like `Bars` of what it counts. `lower` says which ones have it. */
    under?: Snippet<[note: NoteContent]>;
    /** Which rows have an `under`. */
    lower?: (note: NoteContent) => boolean;
  } = $props();
  const { follow, shifts } = useMotion(), glides = shifts();
  let rows = $state.raw<Row[]>(untrack(() => notes.map((note) => ({ note, here: true, open: true }))));
  let heights = $state<Record<string, number>>({});
  const places = new Map<string, HTMLElement>();

  let list = $state<HTMLElement>();
  $effect.pre(() => {
    const next = notes;
    untrack(() => {
      const standing = [...(list?.querySelectorAll<HTMLElement>('[role="listitem"]') ?? [])], at = standing.findIndex((node) => node.contains(document.activeElement));
      const id = rows[at]?.note.id;
      const ids = rows.map(({ note }) => note.id), before = next.map(({ id }) => ids.indexOf(id)).filter((i) => i >= 0);
      // The same ones in another order glide past each other.
      if (list?.isConnected && before.some((spot, i) => i && spot < before[i - 1]!)) { const stood = glides.stood(places.values()); void tick().then(() => glides.go(stood)); }
      rows = rowsAfter(rows, next);
      // Whoever was on a row with the keyboard goes on to the next one when it leaves.
      if (id && !next.some((note) => note.id === id)) void tick().then(() => [...standing.slice(at + 1), ...standing.slice(0, at).toReversed()].flatMap((node) => [...node.querySelectorAll<HTMLElement>('button')]).find((button) => !button.closest('[inert]'))?.focus());
    });
  });
  // A new one is made as part of its neighbour first, and then let go.
  $effect(() => { if (rows.some((row) => row.fresh)) rows = rows.map((row) => (row.fresh ? { note: row.note, here: true, open: true } : row)); });

  const joined = (id: string) => { rows = rows.map((row) => (row.note.id === id && !row.here ? { ...row, open: false } : row)); };
  // The row is pressed as a whole, so the note in it has no button for that itself.
  const plain = (note: NoteContent): NoteContent => ({ ...note, open: undefined });

  /** How much room it takes with the gap under it, and once it takes none any more it is taken out. */
  const place = (id: string): Attachment<HTMLElement> => (node) => {
    const gap = parseFloat(getComputedStyle(node.parentElement!).rowGap) || 0;
    places.set(id, node);
    const still = resized(() => { heights[id] = node.offsetHeight + gap; }, node);
    return () => { still(); places.delete(id); delete heights[id]; };
  };
  const room = (row: Row) => (row.open ? 0 : -(heights[row.note.id] ?? 0));
  /** The rows below it, also those of the next list: they go along when it makes room or leaves. */
  const under = (id: string) => {
    const at = places.get(id), side = at?.closest('[data-layer]') ?? list;
    return [...(side?.querySelectorAll<HTMLElement>('[data-row] [data-lg-member]') ?? [])].filter((glass) => at && !at.contains(glass) && at.compareDocumentPosition(glass) & Node.DOCUMENT_POSITION_FOLLOWING && !glass.closest('[inert], [data-connected="true"]'));
  };
  const closed = (id: string) => { rows = rows.filter((row) => row.note.id !== id || row.open); };
</script>

{#snippet all()}<div bind:this={list} role="list" aria-label={label}>
  <Group gap="gap" down>
    {#each rows as row (row.note.id)}
      <div class="place" role="listitem" data-row={row.note.id} data-arrives {@attach place(row.note.id)} {@attach follow('--room', () => room(row), 'push', 'px', { there: () => closed(row.note.id), pushes: () => under(row.note.id) })}>
        <Surface material="glass" size="row" nest interactive holds={!!row.note.open} art={row.note.art} whole={row.note.big === undefined ? undefined : !!row.note.big} connected={!row.here} onjoin={() => joined(row.note.id)} label={row.note.open && called(row.note)} onclick={row.note.open}>
          <div class="holds" class:lower={!!below && lower?.(row.note)}><Swap id={reads(row.note)} what={row.note} fit={row.note.big === undefined ? false : 'high'}>{#snippet children(note)}<Note short big={note.big} note={plain(note)} />{/snippet}</Swap>{#if below && lower?.(row.note)}{@render below(row.note)}{/if}</div>
        </Surface>
      </div>
    {/each}
  </Group>
</div>{/snippet}

{#if named}<Stack gap="nest"><div data-beside data-ends="all" data-arrives><Text as="h3">{label}</Text></div>{@render all()}</Stack>{:else}{@render all()}{/if}

<style>
  .holds { display: contents; }
  .lower { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-nest); width: 100%; }
  .place { --room: 0px; margin-block-end: var(--room); }
</style>
