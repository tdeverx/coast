<!-- The player on the whole screen, and how it comes out of the small one: a film, a series, a record, and a film someone else has the controls of. -->
<script lang="ts">
  import { Button, Caption, Card, Dock, Edge, Frame, Hands, Hero, Icon, Page, Player, Section, Surface, Text, type NoteContent } from '../../coastal';
  import { FrameRate } from '../../coastal/tools';
  import { from } from '../for-you/media';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { film, Playback, songs } from '../player/playback.svelte';
  import { season } from '../player/season';
  import Whole from '../player/Whole.svelte';
  import PartyChat from '../chat/PartyChat.svelte';
  import { Talk } from '../chat/talk.svelte';

  const titles = from(0), playback = new Playback(), hub = new Hub();
  playback.start(film);
  /** Between the film and the pill that holds its controls. Nobody is here to talk to. */
  const hands = new Hands(), talk = new Talk(() => []);
  $effect(() => hub.stop);
  let room = $state(0), over = $state(false), pinned = $state(true), controls = $state(false), stands = $state(0), said = $state<NoteContent>(), high = $state(0), volume = $state(70);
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
    <Section title="Progress">{#each titles.slice(4) as one (one.id)}<Card shape="wide" art={one.wide} name={one.name} />{/each}</Section>
    <Section title="New to you">{#each titles.slice(1) as one (one.id)}<Card art={one.tall} name={one.name} />{/each}</Section>
  </Page>
{/snippet}

{#snippet stage()}
  <Whole {playback} covered={hub.open} under={said || (playback.offer.length && hands.shows) ? high : 0} {hands} bind:volume bind:controls bind:stands />
{/snippet}
{#snippet bar()}
  <Dock at="top" leave={hub.open ? hub.rest : room} shown={!hub.over && !over && !playback.whole}>{#snippet start()}<Surface material="glass" shape="round"><Icon name="search" /><Text quiet>Search</Text></Surface>{/snippet}</Dock>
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
{#snippet player()}<PartyChat {hub} {talk} party={undefined} {playback} {hands} bind:volume shown={controls} />{/snippet}
{#snippet toast()}<Caption notes={playback.offer} above={stands} aside={hub.open} waits={hands.shows} onleave={playback.stay} bind:saying={said} bind:stands={high} />{/snippet}

<Frame {content} stage={playback.there ? stage : undefined} {bar} {blur} hub={side} {pill} {player} {toast} />
<FrameRate />
