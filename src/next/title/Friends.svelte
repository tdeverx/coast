<!-- What friends made of a title, as far as they share it. Someone who still has to see it only hears that they did. -->
<script lang="ts">
  import { Rows, Section, type NoteContent } from 'coastal';
  import type { WorkSocial } from '#lib/ui/social-enrichment.js';
  import { friendsOf } from './friends';
  let { of, art, quiet = false }: { of?: WorkSocial; /** The title's own picture. */ art?: string; /** Their stars stay out of it. */ quiet?: boolean } = $props();
  const notes = $derived<NoteContent[]>(friendsOf(of, quiet).map(({ id, says, face }) => ({ id, title: says, faces: [face], art })));
</script>

{#if notes.length}<Section title="Friends" list>{#each notes as note (note.id)}<Rows label={note.title} notes={[note]} />{/each}</Section>{/if}
