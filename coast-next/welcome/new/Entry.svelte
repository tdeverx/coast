<!-- Concept piece, not in the kit: the way Backstage, the row it always is, with everyone who watches under it: each as wide as what they use of the line out of the house. -->
<script lang="ts">
  import { Note, Surface, type NoteContent } from '../../../coastal';
  import { from } from '../../for-you/media';
  import { room } from '../list';
  import type { Welcome } from '../welcome.svelte';
  import Bars from './Bars.svelte';
  let { welcome, note }: { welcome: Welcome; /** Its row. */ note: NoteContent } = $props();
  const film = (id: string) => from(0).find((title) => title.id === id)!;
  let over = $state<string>();
  const one = $derived(welcome.playing.find(({ who }) => who === over));
  const line = $derived(one ? `${one.who}, ${one.now} Mb/s` : `${welcome.playing.length} watching, ${welcome.rate} of ${room} Mb/s`);
  const open = (who?: string) => { welcome.picked = who; note.open?.(); };
</script>

<div data-arrives><Surface material="glass" size="row" nest interactive holds label={`${note.title}, ${line}`} onclick={() => open()}>
  <div class="entry"><Note short note={{ ...note, line, open: undefined }} />{#if welcome.playing.length}<Bars lying label="Who uses the line" bars={welcome.playing.map(({ who, title, now }) => ({ id: who, label: `${who}, ${film(title).name}, ${now} megabits a second`, art: film(title).wide, much: now / room }))} onpoint={(id) => { over = id; }} onpick={open} />{/if}</div>
</Surface></div>

<style>
  .entry { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-nest); width: 100%; pointer-events: none; }
</style>
