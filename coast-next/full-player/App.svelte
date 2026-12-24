<!-- The player on the whole screen, and how it comes out of the small one: a film, a series, a record, and a film someone else has the controls of. -->
<script lang="ts">
  import { Bar, Button, Caption, Card, Cell, Edge, Frame, FullPlayer, Hero, Icon, Page, Player, screen, Section, Surface, Text, type NoteContent, type Playing } from '../../coastal';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import { from } from '../for-you/media';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { episodes, film, Showing, songs } from './showing.svelte';

  const titles = from(0), show = new Showing(), hub = new Hub(), now = $derived(show.playing);
  $effect(() => () => { hub.stop(); show.end(); });
  let wide = $state(0), over = $state(false), pinned = $state(true), controls = $state(false), stands = $state(0), said = $state<NoteContent>(), high = $state(0);
  // What played stays drawn while the picture leaves.
  let last = $state.raw<Playing>(film);
  $effect.pre(() => { if (now) last = now; });
  const play = (what: Playing, host?: string) => { show.start(what); show.host = host; show.full(); };
  const song = $derived(last.kind === 'song');
</script>

{#snippet lead()}<Hero titles={[{ id: titles[0].name, name: titles[0].name, art: titles[0].wide }]}>{#snippet actions()}
    <Button label="Film" onclick={() => play(film)} />
    <Button label="Series" onclick={() => play(episodes[0]!)} />
    <Button label="Music" onclick={() => play(songs[0]!)} />
    <Button label="Party" onclick={() => play(film, 'Rowan')} />
  {/snippet}</Hero>{/snippet}
{#snippet content()}
  <Page hero={lead}>
    <Section title="Carry on">{#each titles.slice(4) as one (one.id)}<Card shape="wide" art={one.wide} name={one.name} />{/each}</Section>
    <Section title="New to you">{#each titles.slice(1) as one (one.id)}<Card art={one.tall} name={one.name} />{/each}</Section>
  </Page>
{/snippet}

{#snippet pick(all: string[], now: string, set: (to: string) => void)}{#each all as one (one)}<Cell label={one} pressed={one === now} one onclick={() => set(one)} />{/each}{/snippet}
{#snippet subtitles()}{@render pick(['Off', 'English', 'Norwegian', 'French'], show.subtitles, (to) => (show.subtitles = to))}{/snippet}
{#snippet quality()}{@render pick(['Original', '4K', '1080p', '720p'], show.quality, (to) => (show.quality = to))}{/snippet}
{#snippet sound()}{@render pick(['English', 'Norwegian', 'Commentary'], show.sound, (to) => (show.sound = to))}{/snippet}
{#snippet set()}
  <Cell label="Quality" icon="hd" value={show.quality} opens menu={quality} />
  <Cell label="Sound" icon="volume" value={show.sound} opens menu={sound} />
{/snippet}
{#snippet tools()}
  <Button bare material="none" icon="subtitles" label="Subtitles" menu={subtitles} />
  <Button bare material="none" icon="settings05" label="Quality and sound" menu={set} />
{/snippet}
{#snippet list()}
  <Section title={song ? 'Up next' : 'Season 2'}>{#each show.list as one (one.id)}<Card shape={song ? 'square' : 'wide'} caption art={one.art} name={one.kind === 'song' ? one.title : one.line!.slice(7)} line={one.id === now?.id ? 'Playing' : one.kind === 'song' ? one.line : one.line!.slice(0, 5)} onclick={() => show.start(one)} />{/each}</Section>
{/snippet}

{#snippet stage()}
  <FullPlayer playing={last} open={show.open} covered={hub.open} host={show.host} words={show.words} under={said ? high : 0} bind:volume={() => (screen.phone ? undefined : show.volume), (to) => (show.volume = to ?? 0)} bind:muted={show.muted}
    onclose={() => (show.open = false)} ongone={() => (show.there = false)} onplay={show.play} onstop={show.stop} onseek={show.seek} onback={show.back} onskip={show.skip}
    tools={song ? undefined : tools} more={show.list.length ? { label: song ? 'Up next' : 'Episodes', content: list } : undefined} bind:controls bind:stands />
{/snippet}
{#snippet bar()}
  <Bar leave={hub.open ? hub.rest : wide} shown={!hub.over && !over && !show.open}>{#snippet start()}<Surface material="glass" shape="round"><Icon name="search" /><Text quiet>Search</Text></Surface>{/snippet}</Bar>
{/snippet}
{#snippet blur()}
  <Edge at="bottom" by="focus" shade shown={!!said && !controls} stands={high} />
  <Edge at="right" shade shown={hub.open} />
{/snippet}
{#snippet side()}<HubSide {hub} />{/snippet}
{#snippet pill()}
  <Player playing={now} shown={!hub.open} bind:pinned bind:width={wide} bind:over onplay={show.play} onskip={show.skip} onstop={show.stop} onseek={show.seek} onfull={show.full}>
    <HubPill {hub} shown={!show.open || controls || hub.open} />
  </Player>
{/snippet}
{#snippet toast()}<Caption notes={show.offer} above={stands} aside={hub.open} onleave={show.stay} bind:saying={said} bind:stands={high} />{/snippet}

<Frame {content} stage={show.there ? stage : undefined} {bar} {blur} hub={side} {pill} {toast} />
<FrameRate />
