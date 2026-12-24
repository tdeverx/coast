<!-- Albums and collections. Flick through the covers; what is in the one you stop at is right underneath. -->
<script lang="ts">
  import Carousel from '../../system/hero/Carousel.svelte'; import Shelf from '../demo/pages/Shelf.svelte'; import Rows from '../sidebar/parts/Rows.svelte'; import { useMoves } from '../../system/feel'; import { useCoast } from '../demo/coast.svelte'; import { albumHero, albums, collections, setHero, type Album } from './data'; import { useBrowse } from './browse.svelte';
  let { what, phone }: { what: 'albums' | 'collections'; phone: boolean } = $props(); const coast = useCoast(), browse = useBrowse(), moves = useMoves();
  const playing = (a: Album) => coast.music?.id === a.art && coast.music.playing && a.tracks.includes(coast.music.track), hero = $derived(what === 'albums' ? albumHero(playing) : setHero());
  const album = $derived(albums[browse.at.albums]), set = $derived(collections[browse.at.collections]);
  function track(a: Album, name: string) { if (coast.music?.track === name && coast.music.id === a.art) coast.music.playing = !coast.music.playing; else coast.music = { id: a.art, track: name, at: 0, length: 220, playing: true }; }
  function primary() { if (what === 'albums') track(album, playing(album) ? coast.music!.track : album.tracks[0]); else browse.start(set.titles[0], set.name); }
  const act = (label: string) => { if (label === 'Queue') coast.app.go({ kind: 'place', medium: 'listen', name: 'Queue' }); };
</script>
<div class="flick" class:beside={browse.way === 'beside'}>{#key browse.way}<div in:moves.pop={{ from: 1 }}><Carousel {hero} {phone} beside={browse.way === 'beside'} bind:at={browse.at[what]} onprimary={primary} onaction={act} /></div>{/key}
  {#key browse.at[what]}<div class="in">{#if what === 'albums'}<div class="tracks" in:moves.arrive={{ i: 2 }}><Rows rows={album.tracks.map((label, n) => ({ label, n })).filter((t, i, l) => l.findIndex(x => x.label === t.label) === i).map(({ label, n }) => { const on = coast.music?.track === label && coast.music.id === album.art; return { label, icon: on && coast.music!.playing ? 'pause' as const : 'play' as const, note: `${3 + n % 3}:${String(12 + n * 7).padStart(2, '0')}`, current: on, onclick: () => track(album, label) }; })} /></div>
    {:else}<Shelf title="In this collection" items={set.titles} />{/if}</div>{/key}
</div>
<style>
  .flick { min-height: 100dvh; padding-bottom: 104px; box-sizing: border-box; } .flick :global(.hero > .stage) { margin-left: var(--slide); margin-right: var(--right); } .flick :global(.hero > .under) { margin-left: var(--slide); margin-right: var(--right); } .beside :global(.hero.beside > .stage) { margin-left: 0; } .beside :global(.hero.beside > .under) { margin-right: 0; }
  .in { padding-top: 8px; } .tracks { margin-inline: calc(var(--page) + var(--slide)) calc(var(--page) + var(--right)); display: grid; justify-content: center; } .tracks > :global(*) { width: min(640px, var(--room)); } .beside .tracks { justify-content: start; } .flick:not(.beside) .in :global(h2) { text-align: start; }
</style>
