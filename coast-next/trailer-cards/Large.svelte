<!-- A card that is large to begin with. It has the room, so its trailer plays right there. -->
<script lang="ts">
  import type { Title } from '../search/brain/library';
  import Poster from '../title/Poster.svelte';
  import Does from './Does.svelte';
  import Sound from './Sound.svelte';
  import { trailerOf, type Growing } from './growing.svelte';
  import { Showing } from './showing.svelte';
  let { title, growing, saved, covered = false, onopen, onplay, onsave }: {
    title: Title; growing: Growing; saved: boolean; covered?: boolean;
    onopen: (id: string) => void; onplay: (title: Title, start?: boolean) => void; onsave: (id: string) => void;
  } = $props();
  const film = $derived(trailerOf(title)), showing = new Showing(() => growing.clears);
  let plays = $state(false);
</script>

<svelte:window onpointermove={(event) => { if (plays) showing.stir(event); }} />
{#snippet does()}<Does {title} {saved} {onplay} {onsave} />{/snippet}
{#snippet sound()}<Sound {growing} />{/snippet}
<Poster {title} large {saved} {onopen} {onplay} {onsave} more={{
  does: film && plays ? does : undefined, aloud: film && plays ? sound : undefined, rests: growing.after.ms, hushed: showing.clear, onrest: () => { plays = true; }, onpoint: (is) => { if (!is && plays) { plays = false; showing.stops(); } },
  trailer: film && plays ? { ...film, play: !covered && !showing.over, sound: growing.sound, onplay: showing.starts, onend: showing.ends } : undefined,
}} />
