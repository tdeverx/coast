<!-- The sidebar where a club has no page: every club as a row with the last thing you may read, then your friends. In the other takes only the friends. -->
<script lang="ts">
  import { Button, Cell, Cells, Rows, Stack, type NoteContent } from '../../coastal';
  import { friends } from '../friends/who';
  import { app } from './app.svelte';
  import { clubs, face, faces, wideOf } from './club.svelte';
  const notes = $derived(clubs.map((club): NoteContent => { const last = club.heard.at(-1); return { id: club.id, big: true, title: club.name, line: last ? `${last.who}: ${last.text}` : club.due, art: wideOf(club.now!), faces: faces(club.others), news: club.heard.length > 2 ? 2 : undefined, open: () => app.open(club) }; }));
  const people = friends.slice(0, 5).map(({ name, doing, seen, how }): NoteContent => ({ id: name, title: name, line: seen ?? (how === 'open' ? 'Open to join' : how[0]!.toUpperCase() + how.slice(1)), faces: [face(name, true)] }));
</script>

<Stack>
  {#if app.take.side}<Rows label="Your clubs" named {notes} /><Cells label="More clubs"><Cell icon="plus" label="New club" opens onclick={() => { app.beside = 'new'; }} /></Cells>{/if}
  <Rows label="Friends" named notes={people} />
</Stack>
