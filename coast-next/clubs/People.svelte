<!-- How far everyone is, as rows with their picture, the furthest first. -->
<script lang="ts">
  import { Rows, type NoteContent } from '../../coastal';
  import { YOU, face, wideOf, type Club } from './club.svelte';
  let { club }: { club: Club } = $props();
  const notes = $derived(club.who.toSorted((a, b) => club.at[b]! - club.at[a]!).map((name): NoteContent => ({ id: name, title: name, line: club.far(name), faces: [face(name, name !== YOU)], done: club.all > 1 ? club.at[name]! / club.all : undefined, actions: name === YOU && !club.through ? [{ text: club.single ? 'Seen it' : club.place(club.mine + 1), run: club.on }] : undefined })));
</script>

<Rows label="How far everyone is" {notes} />
