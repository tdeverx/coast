<!-- Concept piece: what the ways in under Yours lead to, in the sidebar. What you put away, your lists and what is in one, and what you asked for. The same rows and lines as every page there. -->
<script lang="ts">
  import { Cell, Cells, Rows, Stack, type NoteAction } from '../../../coastal';
  import { from } from '../../for-you/media';
  import type { Hub } from '../../hub/sidebar.svelte';
  import type { Welcome } from '../welcome.svelte';
  let { id, welcome, hub }: { id: string; welcome: Welcome; hub: Hub } = $props();
  const film = (id: string) => from(0).find((title) => title.id === id)!, shows = (id: string) => () => hub.shows?.(id);
  const list = $derived(welcome.lists.find((one) => `lists/${one.id}` === id));
  const play = (id: string): NoteAction => ({ text: `Play ${film(id).name}`, icon: 'play', tone: 'success', run: shows(id) });
</script>

<Stack>
  {#if id === 'later'}<Rows label="Later" notes={welcome.later.map(({ title, line }) => ({ id: title, title: film(title).name, line, art: film(title).wide, open: shows(title), actions: [play(title), { text: `Take ${film(title).name} off`, icon: 'close', run: () => welcome.drop(title) }] }))} />
  {:else if id === 'lists'}<Cells label="Lists">{#each welcome.lists as { id, name, titles } (id)}<Cell art={film(titles[0]!).wide} label={name} line={`${titles.length} titles`} opens onclick={() => welcome.into('lists', id)} />{/each}</Cells>
  {:else if list}<Rows label={list.name} notes={list.titles.map((title) => ({ id: title, title: film(title).name, art: film(title).wide, open: shows(title), actions: [play(title)] }))} />
  {:else if id === 'requests'}<Rows label="Your requests" notes={welcome.asked.map(({ title, line, state }) => ({ id: title, title: film(title).name, line, art: film(title).wide, open: shows(title), done: state === 'coming' ? 0.6 : undefined, actions: state === 'ready' ? [play(title)] : state === 'asked' ? [{ text: `Cancel ${film(title).name}`, icon: 'close', tone: 'danger', run: () => welcome.cancel(title) }] : [] }))} />{/if}
</Stack>
