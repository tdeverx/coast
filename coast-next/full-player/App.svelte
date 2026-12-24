<!-- The player on the whole screen, and how it comes out of the small one: a film, a series, a record, and a film someone else has the controls of. -->
<script lang="ts">
  import { Bar, Button, Caption, Card, Edge, Frame, Hero, Icon, Page, Player, Section, Surface, Text, type NoteContent } from '../../coastal';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import { from } from '../for-you/media';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { episode, film, Playback, songs, type Among } from '../player/playback.svelte';
  import Whole from '../player/Whole.svelte';

  const titles = from(0), wide = (id: string) => titles.find((one) => one.id === id)!.wide, playback = new Playback(), hub = new Hub();
  playback.start(film);
  $effect(() => hub.stop);
  const season: Among = { title: 'Season 2', list: [['Low Water', 'kestrel-station', 47], ['The Long Tide', 'hollow-tide', 48], ['Signal Lamp', 'saltglass', 46], ['What the Gulls Know', 'understory', 48], ['Harbour Day', 'amber-route', 52]]
    .map(([name, still, minutes], at) => episode({ id: `kestrel-${at + 1}`, name: String(name), series: 'Kestrel Station', season: 'Season 2', at, art: wide(String(still)), minutes: Number(minutes) })) };
  let room = $state(0), over = $state(false), pinned = $state(true), controls = $state(false), stands = $state(0), said = $state<NoteContent>(), high = $state(0);
  const play = (...what: Parameters<Playback['start']>) => { playback.start(...what); playback.full(); };
</script>

{#snippet lead()}<Hero titles={[{ id: titles[0].name, name: titles[0].name, art: titles[0].wide }]}>{#snippet actions()}
    <Button label="Film" onclick={() => play(film)} />
    <Button label="Series" onclick={() => play(season.list[0]!, season)} />
    <Button label="Music" onclick={() => play(songs.list[0]!)} />
    <Button label="Party" onclick={() => { play(film); playback.host = 'Rowan'; }} />
  {/snippet}</Hero>{/snippet}
{#snippet content()}
  <Page hero={lead}>
    <Section title="Carry on">{#each titles.slice(4) as one (one.id)}<Card shape="wide" art={one.wide} name={one.name} />{/each}</Section>
    <Section title="New to you">{#each titles.slice(1) as one (one.id)}<Card art={one.tall} name={one.name} />{/each}</Section>
  </Page>
{/snippet}

{#snippet stage()}
  <Whole {playback} covered={hub.open} under={said ? high : 0} bind:controls bind:stands />
{/snippet}
{#snippet bar()}
  <Bar leave={hub.open ? hub.rest : room} shown={!hub.over && !over && !playback.whole}>{#snippet start()}<Surface material="glass" shape="round"><Icon name="search" /><Text quiet>Search</Text></Surface>{/snippet}</Bar>
{/snippet}
{#snippet blur()}
  <Edge at="bottom" by="focus" shade shown={!!said && !controls} stands={high} />
  <Edge at="right" shade shown={hub.open} />
{/snippet}
{#snippet side()}<HubSide {hub} />{/snippet}
{#snippet pill()}
  <Player playing={playback.playing} shown={!hub.open} bind:pinned bind:width={room} bind:over onplay={playback.flip} onskip={playback.skip} onstop={playback.stop} onseek={playback.seek} onfull={playback.full}>
    <HubPill {hub} shown={!playback.whole || controls || hub.open} />
  </Player>
{/snippet}
{#snippet toast()}<Caption notes={playback.offer} above={stands} aside={hub.open} onleave={playback.stay} bind:saying={said} bind:stands={high} />{/snippet}

<Frame {content} stage={playback.there ? stage : undefined} {bar} {blur} hub={side} {pill} {toast} />
<FrameRate />
