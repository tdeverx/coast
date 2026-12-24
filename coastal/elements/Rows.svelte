<!--
  Notes under each other, each a row of glass on the picture of what it is about. A new one pulls away from its neighbour,
  one that is dealt with flows back into it and the rest close up. One that says something else changes in its place.
-->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import Group from '../materials/Group.svelte';
  import { useMotion } from '../materials/linked.svelte';
  import Swap from '../materials/Swap.svelte';
  import Note from './Note.svelte';
  import { rowsAfter, type NoteContent, type Row } from './note';
  import Surface from './Surface.svelte';
  let { notes, label }: {
    /** In the order they stand. Take one out and it leaves, hand over a new one with the same `id` and it changes. */
    notes: NoteContent[];
    /** What a screen reader calls them together. */
    label: string;
  } = $props();
  const { follow } = useMotion();
  let rows = $state.raw<Row[]>(untrack(() => notes.map((note) => ({ note, here: true, open: true }))));
  let heights = $state<Record<string, number>>({});

  let list = $state<HTMLElement>();
  $effect.pre(() => {
    const next = notes;
    untrack(() => {
      const standing = [...(list?.querySelectorAll<HTMLElement>('[role="listitem"]') ?? [])], at = standing.findIndex((node) => node.contains(document.activeElement));
      const id = rows[at]?.note.id;
      rows = rowsAfter(rows, next);
      // Whoever was on a row with the keyboard goes on to the next one when it leaves.
      if (id && !next.some((note) => note.id === id)) void tick().then(() => [...standing.slice(at + 1), ...standing.slice(0, at).toReversed()].flatMap((node) => [...node.querySelectorAll<HTMLElement>('button')]).find((button) => !button.closest('[inert]'))?.focus());
    });
  });
  // A new one is made as part of its neighbour first, and then let go.
  $effect(() => { if (rows.some((row) => row.fresh)) rows = rows.map((row) => (row.fresh ? { note: row.note, here: true, open: true } : row)); });

  const joined = (id: string) => { rows = rows.map((row) => (row.note.id === id && !row.here ? { ...row, open: false } : row)); };
  /** What it says and offers. Something else there is another thing to read. */
  const said = ({ title, line, actions = [] }: NoteContent) => [title, line, ...actions.map(({ text }) => text)].join('\n');
  // The row is pressed as a whole, so the note in it has no button for that itself.
  const plain = (note: NoteContent): NoteContent => ({ ...note, open: undefined });

  /** How much room it takes with the gap under it, and once it takes none any more it is taken out. */
  const place = (id: string): Attachment<HTMLElement> => (node) => {
    const gap = parseFloat(getComputedStyle(node.parentElement!).rowGap) || 0;
    const size = new ResizeObserver(() => { heights[id] = node.offsetHeight + gap; });
    size.observe(node);
    return () => { size.disconnect(); delete heights[id]; };
  };
  const room = (row: Row) => (row.open ? 0 : -(heights[row.note.id] ?? 0));
  const closed = (id: string) => { rows = rows.filter((row) => row.note.id !== id || row.open); };
</script>

<div bind:this={list} role="list" aria-label={label}>
  <Group gap="gap" down>
    {#each rows as row (row.note.id)}
      <div class="place" role="listitem" {@attach place(row.note.id)} {@attach follow('--room', () => room(row), 'push', 'px', () => closed(row.note.id))}>
        <Surface material="glass" size="row" nest holds={!!row.note.open} art={row.note.art} connected={!row.here} onjoin={() => joined(row.note.id)} label={row.note.open && [row.note.title, row.note.line].filter(Boolean).join(', ')} onclick={row.note.open}>
          <Swap id={said(row.note)} what={row.note} fit={false}>{#snippet children(note)}<Note short note={plain(note)} />{/snippet}</Swap>
        </Surface>
      </div>
    {/each}
  </Group>
</div>

<style>
  .place { --room: 0px; margin-block-end: var(--room); }
</style>
