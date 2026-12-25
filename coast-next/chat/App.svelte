<!-- A party that talks: a film on the whole screen, and the chat in its corner. Leave the film and the chat stays with you on the page. -->
<script lang="ts">
  import { Bar, Button, Card, Cell, Edge, Frame, Hands, Hero, Icon, Page, Player, Section, Surface, Text } from '../../coastal';
  import { from } from '../for-you/media';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { people } from '../hub/people';
  import { Hub } from '../hub/sidebar.svelte';
  import { film, Playback, songs } from '../player/playback.svelte';
  import { season } from '../player/season';
  import Whole from '../player/Whole.svelte';
  import PartyChat from './PartyChat.svelte';
  import { Talk } from './talk.svelte';

  const titles = from(0), playback = new Playback(), hub = new Hub(), friends = ['rowan', 'june', 'sol'].map((id) => { const { name, face } = people.find((one) => one.id === id)!; return { name, art: face }; }), talk = new Talk(() => friends);
  playback.start(film);
  playback.subtitles = 'Off';
  playback.full();
  $effect(() => () => { hub.stop(); talk.stop(); });
  let room = $state(0), over = $state(false), pinned = $state(true), controls = $state(false), rises = $state(0), as = $state(true), open = $state(false), volume = $state(70);
  let solo = $state(false);
  const hands = new Hands();
  const play = (...what: Parameters<Playback['start']>) => { playback.start(...what); playback.full(); };
  const at = $derived(hub.settings.now['pill-side']);
</script>

{#snippet lead()}<Hero titles={[{ id: titles[0].name, name: titles[0].name, art: titles[0].wide }]}>{#snippet actions()}<Button icon="play" label="Back to the film" onclick={playback.full} />{/snippet}</Hero>{/snippet}
{#snippet content()}
  <Page hero={lead}>
    <Section title="Progress">{#each titles.slice(4) as one (one.id)}<Card shape="wide" art={one.wide} name={one.name} />{/each}</Section>
    <Section title="New to you">{#each titles.slice(1) as one (one.id)}<Card art={one.tall} name={one.name} />{/each}</Section>
  </Page>
{/snippet}
{#snippet stage()}<Whole {playback} covered={hub.open} quiet={open} hands={as ? hands : undefined} bind:volume bind:controls bind:stands={rises} />{/snippet}
{#snippet tries()}
  <Cell label="A friend says something" icon="chat" onclick={talk.speak} />
  <Cell label="Friends react" icon="smile" onclick={talk.cheer} />
  <Cell label="The film's controls" heading />
  <Cell label="In the chat's pill" pressed={as} one keeps onclick={() => (as = true)} />
  <Cell label="Along the foot" pressed={!as} one keeps onclick={() => (as = false)} />
  <Cell label="What is on" heading />
  <Cell label="A film" icon="film" onclick={() => play(film)} />
  <Cell label="A series" icon="party" onclick={() => play(season.list[0]!, season)} />
  <Cell label="The intro of an episode" icon="skip" onclick={() => { const one = season.list[0]!; play({ ...one, at: one.chapters![1]!.at }, season); }} />
  <Cell label="Music" icon="headphones" onclick={() => play(songs.list[0]!, songs)} />
  <Cell label="Where the pill lives" heading />
  <Cell label="Bottom right" pressed={at === 'right'} one keeps onclick={() => (hub.settings.now['pill-side'] = 'right')} />
  <Cell label="In the middle" pressed={at === 'middle'} one keeps onclick={() => (hub.settings.now['pill-side'] = 'middle')} />
  <Cell label="Bottom left" pressed={at === 'left'} one keeps onclick={() => (hub.settings.now['pill-side'] = 'left')} />
  <Cell label="Watching alone" pressed={solo} keeps onclick={() => (solo = !solo)} />
  <Cell label="Friends start by themselves" pressed={talk.alive} keeps onclick={() => (talk.alive = !talk.alive)} />
{/snippet}
{#snippet bar()}
  <Bar leave={hub.open ? hub.rest : room + 104} shown={!hub.over && !over && !playback.whole}>{#snippet start()}<Surface material="glass" shape="round"><Icon name="search" /><Text quiet>Search</Text></Surface>{/snippet}</Bar>
{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub.open} />{/snippet}
{#snippet side()}<HubSide {hub} />{/snippet}
{#snippet pill()}
  <Player playing={playback.playing} shown={!hub.open} bind:pinned bind:width={room} bind:over onplay={playback.flip} onskip={playback.skip} onstop={playback.stop} onseek={playback.seek} onfull={playback.full}>
    <HubPill {hub} notes={[]} shown={!playback.whole || controls || hub.open} />
  </Player>
{/snippet}
{#snippet player()}
  <Bar shown={!hub.over && !over && !hub.open} leave={(playback.whole ? hub.rest : room) + 104}>{#snippet end()}<Button icon="sparkle" label="Try" menu={tries} />{/snippet}</Bar>
  <PartyChat {hub} {talk} party={solo ? undefined : 'demo'} {playback} hands={as ? hands : undefined} bind:volume keys={playback.whole && !hub.open} bind:open above={playback.whole && !as ? rises : 0} shown={!playback.whole || controls || hub.open} />
{/snippet}

<Frame {content} stage={playback.there ? stage : undefined} {bar} {blur} hub={side} {pill} {player} />
