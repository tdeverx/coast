<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { all: true }, more: [{ title: 'past', all: { 'During an intro': { all: false, past: { type: 'Intro', start: 1690, end: 1780, name: 'Intro', label: 'Skip intro' } }, 'During an intro, grown': { past: { type: 'Intro', start: 1690, end: 1780, name: 'Intro', label: 'Skip intro' } } } }, { title: 'player', all: { 'On the page of a show': { of: 'show' }, 'On a page, with buttons of its own': { of: 'world' } } }] };
</script>
<script lang="ts">
  import { Cell, Cells, Controls, Hands, Surface, type Held } from '../../index';
  import Plate from '../../tools/Plate.svelte';
  import { film, titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const of = $derived(options.of);
  const hands = new Hands();
  let at = $state(film.at), said = $state('Off'), volume = $state(70), muted = $state(false);
  let look = $state<number>();
  const there = (at: number) => titles[Math.min(titles.length - 1, Math.max(0, Math.floor(at)))]!, show = (at?: number) => { if (at !== undefined) look = Math.floor(at) + 0.5; };
  const page = $derived<Held>({ hands, play: 'Resume', onplay: () => {}, onstop: () => {}, onlook: show, onseek: show, onback: () => show((look ?? 2) - 1), onskip: () => show((look ?? 2) + 1),
    playing: { kind: 'page', one: 'episode', id: 'show', title: 'A show', at: 2.4, length: titles.length, look, chapters: [{ at: 0, title: 'Season 1' }, { at: 3, title: 'Season 2' }], what: (at) => ({ id: there(at).id, name: there(at).name, art: there(at).wide, at: `${titles.indexOf(there(at)) + 1} of ${titles.length}`, rest: `${titles.length - titles.indexOf(there(at)) - 1} to go` }) },
    pages: [{ id: 'back', icon: 'history', label: 'Back to where you are', disabled: look === undefined, onclick: () => (look = undefined) }, ...(of === 'world' ? [{ id: 'order', icon: 'sliders', label: 'Order', menu: words } as const] : [])] });
  const player = $derived<Held>({ hands, playing: { ...film, at }, volume, muted, pages: [{ id: 'words', icon: 'subtitles', label: 'Subtitles', content: words }],
    onplay: () => {}, onstop: () => {}, onseek: (to) => (at = to), onvolume: (to) => { volume = to; muted = false; }, onmute: () => (muted = !muted) });
</script>

{#snippet words()}<Cells title="Subtitles" material="fill">{#each ['Off', 'English'] as one (one)}<Cell label={one} pressed={one === said} one onclick={() => (said = one)} />{/each}</Cells>{/snippet}
<!-- `Chat` says how wide it gets and where play stands. By itself there is no play in it. -->
<Plate><Surface material="glass" size="panel" shape="pill" nest fit><Controls {...options} player={of ? page : player} social={!of} /></Surface></Plate>
