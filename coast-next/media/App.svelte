<!-- The ideas for books, comics, audiobooks, music and games, each in its place in Coast, with everything round it. The bar at the foot goes from one to the next. `#5` in the address is where a link can go. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Card, Cell, Chat, Dock, Edge, Frame, FullPlayer, Hands, Player, screen, Section, Stack, Surface, Swap, Tracker, type Held } from '../../coastal';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import Among from '../player/Among.svelte';
  import { Playback, type Item } from '../player/playback.svelte';
  import { Bar as Search, provideBar } from '../search/brain/bar.svelte';
  import SearchBar from '../search/SearchBar.svelte';
  import Books from './Books.svelte';
  import Comics from './Comics.svelte';
  import { album, book, chapterAt, chapters, heard, record, song, tracks } from './data';
  import Games from './Games.svelte';
  import Guided from './Guided.svelte';
  import { ideas, type Does } from './ideas';
  import Music from './Music.svelte';
  import Sleep from './Sleep.svelte';
  import Story from './Story.svelte';

  const clean = new URLSearchParams(location.search).has('clean');
  const search = new Search(), hub = new Hub(search.shared), playback = new Playback(), hands = new Hands();
  provideBar(search);
  const alone = $derived(screen.phone && search.open);
  $effect(() => { if (search.open) hub.open = false; });
  $effect(() => hub.stop);
  let wide = $state(0), over = $state(false), controls = $state(false), stands = $state(0), volume = $state(70), look = $state<number>(), stops = $state('Off'), sings = $state(true);

  const read = heard.chapters.map(({ title, number, minutes }): Item => ({ id: number === 1 ? heard.id : `${heard.id} ${number}`, kind: 'song', as: 'book', title: heard.name, line: `${number}. ${title}`, art: heard.art, at: number === 1 ? heard.at : 0, length: number === 1 ? heard.length : minutes * 60, chapters: [{ at: 0, title }], short: { name: `${number}. ${title}`, line: `${minutes} min` } }));
  const sung: Item = { id: song.id, kind: 'song', as: 'record', title: song.name, line: song.by, art: song.art, at: song.at, length: song.length };
  const pressed = record.tracks.map(({ name, length }): Item => ({ ...sung, id: name === song.name ? song.id : `${record.name} ${name}`, title: name, at: 0, length }));
  const hear: Does['hear'] = (what, whole) => {
    if (what === 'book') playback.start(read[0]!, { title: 'Chapters', list: read });
    else if (what === 'song') playback.start(sung);
    else if (what === 'record') playback.start(sung, { title: 'Up next', list: pressed });
    else {
      const [of, i] = [what.id.split(' ').slice(0, -1).join(' '), Number(what.id.split(' ').at(-1))], item: Item = { id: what.id, kind: 'song', title: what.name, line: what.by, art: what.art, at: what.at ?? 0, length: what.length };
      playback.start(item, of === album.id ? { title: 'Up next', list: tracks.map(({ name, length }, at) => (at === i ? item : { ...item, id: `${of} ${at}`, title: name, length })) } : undefined);
    }
    if (whole) playback.full();
  };
  const numberIn = () => { const asked = Number(location.hash.slice(1)); return ideas.some(({ number }) => number === asked) ? asked : 1; };
  let number = $state(numberIn());
  const idea = $derived(ideas.find((one) => one.number === number)!);
  /** What an idea starts with. */
  const begins = (to: number) => { if (to === 3) hear('book', true); else if (to === 13) hear('song', true); else if (to === 20) hear('record', true); else if (to === 11) hear({ id: `${album.id} 5`, name: tracks[5]!.name, by: album.by, art: album.art, length: tracks[5]!.length, at: 70 }); };
  const go = (to: number) => { playback.stop(); hub.beside = undefined; look = undefined; number = ((to - 1 + ideas.length) % ideas.length) + 1; history.replaceState(null, '', `#${number}`); scrollTo(0, 0); begins(number); };
  untrack(() => begins(number));
  $effect(() => { const hears = () => go(numberIn()); addEventListener('hashchange', hears); return () => removeEventListener('hashchange', hears); });
  const does: Does = { go, hear };
  /** What it says. The words of a song can be turned off, and then the record has the room. */
  const said = $derived(playback.last.id === heard.id ? heard.lines : playback.last.id === song.id ? song.lines : undefined);
  const lines = $derived(sings || playback.last.id !== song.id ? said : undefined);
  const turning = $derived({ ...record, on: Math.max(0, pressed.findIndex(({ id }) => id === playback.last.id)), onpick: (track: number) => playback.pick(pressed[track]!.id) });
  const now = $derived(playback.playing && { id: playback.playing.id, at: playback.playing.at, paused: playback.playing.paused });
  const player = $derived.by((): Held | undefined => {
    if (!playback.whole) return;
    const { last: playing, flip, stop, seek, back, skip } = playback, reads = playing.title === heard.name;
    return { hands, playing, volume: screen.phone ? undefined : volume, muted: playback.muted, onplay: flip, onstop: stop, onseek: seek, onback: back, onskip: skip, onvolume: (to) => { volume = to; playback.muted = false; }, onmute: () => { playback.muted = !playback.muted; },
      pages: [...(reads ? [{ id: 'sleep', icon: 'moon' as const, label: 'Stop by itself', menu: sleep }] : []), ...(said && !reads ? [{ id: 'lyrics', icon: 'subtitles' as const, label: 'Lyrics', pressed: sings, onclick: () => (sings = !sings) }] : []), { id: 'list', icon: 'list' as const, label: reads ? 'Chapters' : 'Up next', content: list }] };
  });
  const at = $derived(look ?? book.page), what = (page: number) => { const one = chapterAt(page); return { id: one.title, name: one.title, line: book.name, at: `Page ${Math.max(1, Math.round(page))}`, rest: `${book.pages - Math.round(page)} to go` }; };
  const none = () => {};
</script>

<svelte:window onkeydown={(event) => { search.shortcut(event); if (event.target !== document.body || search.open || playback.whole || number === 6) return; const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (by) go(number + by); }} />

{#snippet sleep()}{#each ['Off', 'At the end of the chapter', 'In 15 minutes', 'In 30 minutes', 'When I stop moving'] as one (one)}<Cell label={one} pressed={stops === one} onclick={() => (stops = one)} />{/each}{/snippet}
{#snippet list()}<Among {playback} />{/snippet}
{#snippet corner()}{#if number === 3 || playback.last.id === heard.id}<Button material="clear" icon="book" label="Read from here" onclick={() => go(2)} />{/if}{/snippet}
{#snippet content()}
  <Swap id={String(number)} what={number}>
    {#snippet children(number, here)}
      {@const covered = search.open || playback.whole || !here}
      {#if number === 20}<Music as="album" {does} {covered} {now} />
      {:else if number === 1}<Books as="shelf" {does} {covered} />
      {:else if number < 4}<Books as="book" {does} {covered} />
      {:else if number < 7}<Comics as={number === 5 ? 'every' : 'run'} {does} covered={covered || number === 6} />
      {:else if number === 7}<Comics as="order" {does} {covered} />
      {:else if number === 8}<Sleep {does} {covered} />
      {:else if number < 15}<Music as={number === 9 ? 'crate' : number === 11 ? 'record' : number === 12 ? 'artist' : number === 14 ? 'radio' : 'album'} {does} {covered} {now} />
      {:else if number < 19}<Games as={number === 15 ? 'evening' : number === 16 ? 'game' : number === 17 ? 'picture' : 'draw'} {does} {covered} />
      {:else}<Story {does} {covered} />{/if}
    {/snippet}
  </Swap>
{/snippet}
{#snippet stage()}
  {#if number === 6}<Guided onclose={() => go(4)} />
  {:else}<FullPlayer playing={playback.last} open={playback.whole} covered={hub.open} {hands} {lines} record={number === 20 && playback.last.kind === 'song' ? turning : undefined} {corner} bind:volume bind:muted={playback.muted} bind:controls bind:stands onclose={playback.leave} ongone={() => { playback.there = false; }} onplay={playback.flip} onstop={playback.stop} onseek={playback.seek} onback={playback.back} onskip={playback.skip} />{/if}
{/snippet}
{#snippet bar()}<Dock at="top" shown={!hub.over && !over && !playback.whole && number !== 6} whole={alone} leave={hub.open ? hub.rest : wide}>{#snippet beside(room)}<SearchBar {room} />{/snippet}</Dock>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub.open} />{/snippet}
{#snippet side()}<HubSide {hub} first={playback.row} />{/snippet}
{#snippet pill()}
  <Player playing={playback.playing} shown={!hub.open && !alone && number !== 6} bind:width={wide} bind:over onplay={playback.flip} onskip={playback.skip} onstop={playback.stop} onseek={playback.seek} onfull={playback.full}>
    <HubPill {hub} notes={hub.history.notes} onleave={hub.history.leave} shown={!alone && number !== 6 && (!playback.whole || controls || hub.open)} />
  </Player>
{/snippet}
{#snippet talks()}<Chat lines={[]} {player} alone at="middle" shown={!!player && controls} aside={hub.open} onsend={none} onreact={none} ongone={none} />{/snippet}
{#snippet menu()}{#each ideas as { number: to, of, name } (to)}<Cell label={`${to}. ${name}`} value={of} pressed={to === number} onclick={() => go(to)} />{/each}{/snippet}
{#snippet reads()}<Button bare material="clear" icon="book" label="Read on" onclick={none} />{/snippet}
{#snippet hears()}<Button bare material="none" icon="headphones" label="Listen on" onclick={() => hear('book', true)} />{/snippet}
{#snippet toast()}
  {#if !playback.whole && !hub.open && !alone}
    {#if number === 2}<Dock at="bottom" wide><Tracker label={book.name} at={book.page} length={book.pages} {look} {chapters} {what} onlook={(to) => (look = to)} start={reads} end={hears} /></Dock>{/if}
    {#if !clean}<Dock at="bottom" above={number === 2}><Surface fit><Button bare icon="left" label="Idea before" onclick={() => go(number - 1)} /><Button label={`${number}. ${idea.name}`} menu={menu} /><Button bare icon="right" label="Next idea" onclick={() => go(number + 1)} /></Surface></Dock>{/if}
  {/if}
{/snippet}

<Frame {content} stage={playback.there || number === 6 ? stage : undefined} {bar} {blur} hub={side} {pill} player={talks} {toast} />
