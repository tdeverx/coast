<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { all: true }, more: [{ title: 'past', all: { 'During an intro': { all: false, past: { type: 'Intro', start: 1690, end: 1780, name: 'Intro', label: 'Skip intro' } }, 'During an intro, grown': { past: { type: 'Intro', start: 1690, end: 1780, name: 'Intro', label: 'Skip intro' } } } }] };
</script>
<script lang="ts">
  import { Cell, Cells, Controls, Hands, Surface, type Held } from '../../index';
  import Plate from '../../tools/Plate.svelte';
  import { film } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const hands = new Hands();
  let at = $state(film.at), said = $state('Off'), volume = $state(70), muted = $state(false);
  const player = $derived<Held>({ hands, playing: { ...film, at }, volume, muted, pages: [{ id: 'words', icon: 'subtitles', label: 'Subtitles', content: words }],
    onplay: () => {}, onstop: () => {}, onseek: (to) => (at = to), onvolume: (to) => { volume = to; muted = false; }, onmute: () => (muted = !muted) });
</script>

{#snippet words()}<Cells title="Subtitles" material="fill">{#each ['Off', 'English'] as one (one)}<Cell label={one} pressed={one === said} one onclick={() => (said = one)} />{/each}</Cells>{/snippet}
<!-- `Chat` says how wide it gets and where play stands. By itself there is no play in it. -->
<Plate><Surface material="glass" size="panel" shape="pill" nest fit><Controls {...options} {player} social /></Surface></Plate>
