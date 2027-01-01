<!-- The sidebar as it opens: your friends. -->
<script lang="ts">
  import { Rows, type NoteContent } from '../../coastal';
  import { friends } from '../friends/who';
  import { face } from './club.svelte';
  const people = friends.slice(0, 5).map(({ name, seen, how }): NoteContent => ({ id: name, title: name, line: seen ?? (how === 'open' ? 'Open to join' : how[0]!.toUpperCase() + how.slice(1)), faces: [face(name, true)] }));
</script>

<Rows label="Friends" named notes={people} />
