<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true };
</script>
<script lang="ts">
  import { Caption, Edge, Frame, type NoteContent } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import { notes } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let all = $state.raw<NoteContent[]>([notes.invite, notes.ready]), saying = $state<NoteContent>(), stands = $state(0);
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet blur()}<Edge at="bottom" by="focus" shade shown={!!saying} above={options.above} {stands} art={saying?.art} />{/snippet}
{#snippet toast()}<Caption {...options} notes={all} onleave={(note) => (all = all.filter(({ id }) => id !== note.id))} bind:saying bind:stands />{/snippet}
<Frame {content} {blur} {toast} />
