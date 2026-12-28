<!-- What they are on right now, each on the picture of it. Whoever is Open can be joined without asking. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Rows, Section, type NoteContent } from '../../coastal';
  import { NOW, evening, face } from './feed';
  import type { Does } from './ideas';
  import { wideOf } from './pool';
  let { does, beside }: { does: Does; /** What stands before it, in the same columns. */ beside?: Snippet } = $props();
  const on = $derived(evening.map(({ name, all }): NoteContent => {
    const { title, line, at, minutes } = all.at(-1)!, joined = does.joined(name), open = name === 'Mira', both = name === 'Joss';
    return { id: name, big: true, title: title.name, line: both ? 'Joss and Devi, 68 min left' : `${name}, ${line[0]!.toLowerCase()}${line.slice(1)}`, faces: both ? [face('Joss', true), face('Devi', true)] : [face(name, true)], art: wideOf(title), done: Math.min(1, (NOW - at) / minutes), open: () => does.meet(name), actions: [{ text: joined ? (open ? 'You’re in' : 'Asked') : open ? 'Join' : 'Ask to join', tone: 'success', run: () => does.join(name) }] };
  }));
</script>

{#if beside}<Section title="Here now" list>{@render beside()}<Rows label="On right now" notes={on.slice(0, 3)} /><Rows label="And these" notes={on.slice(3)} /></Section>
{:else}<Section title="On right now" list>{#each on as note (note.id)}<Rows label={`What ${note.id} is on`} notes={[note]} />{/each}</Section>{/if}
