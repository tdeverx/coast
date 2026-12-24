<!-- The small player and the way it opens and closes. The pill in its corner is the same one as everywhere, with the hub it opens. -->
<script lang="ts">
  import { Bar, Button, Cell, Cells, Edge, Frame, Hero, Icon, Media, Note, Page, Pill, Player, Section, Side, Stack, Surface, Swap, Switcher, Text, type NoteContent, type Playing } from '../../coastal';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import { from } from '../for-you/media';
  import { people, statuses, unlock } from '../hub/people';

  const titles = from(0), title = (id: string) => titles.find((one) => one.id === id)!;
  const film: Playing = { id: 'night-ferry', kind: 'film', title: 'Night Ferry', art: title('night-ferry').wide, at: 1710, length: 6840 };
  const songs: Playing[] = [['Slow Harbour', 'emberline', 214], ['Glass Weather', 'low-sun', 187], ['Paper Lanterns', 'paper-astronomers', 242]]
    .map(([name, art, length]) => ({ id: String(name), kind: 'song', title: String(name), line: 'June Alder', art: title(String(art)).wide, at: 0, length: Number(length) }));

  let playing = $state.raw<Playing | undefined>(film), hub = $state(false), who = $state(false), me = $state('morgan'), status = $state('online');
  let notes = $state.raw<NoteContent[]>([]), rest = $state(0), reach = $state(0), said = $state(false), wide = $state(0), over = $state(false), count = 0;
  const change = (next: Partial<Playing>) => { if (playing) playing = { ...playing, ...next }; };
  const play = () => change({ paused: !playing?.paused });
  const skip = () => { const at = songs.findIndex((song) => song.id === playing?.id); playing = { ...songs[(at + 1) % songs.length] }; };
  const stop = () => { playing = undefined; };
  $effect(() => {
    const tick = setInterval(() => { if (playing && !playing.paused) { if (playing.at + 1 >= playing.length && playing.kind === 'song') skip(); else change({ at: Math.min(playing.length, playing.at + 1) }); } }, 1000);
    return () => clearInterval(tick);
  });
  const flip = () => { hub = !hub; if (!hub) who = false; };
  const none = () => {};
  const tell = () => {
    count += 1;
    const rowan = people[1];
    notes = [count % 2 ? { id: `note-${count}`, title: 'Rowan joined your party', line: 'Night Ferry, starting soon', faces: [{ name: rowan.name, art: rowan.face! }], stays: 5 }
      : { id: `note-${count}`, title: 'Winterkeep is ready', line: 'Added to your library', art: title('winterkeep').wide, stays: 5 }, ...notes];
  };
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && hub) flip(); }} />

{#snippet lead()}<Hero art={titles[0].wide}><Stack gap="gap"><Text as="h1" role="hero">{titles[0].name}</Text>
  <Stack across gap="nest"><Button icon="film" label="Play a film" onclick={() => { playing = film; }} /><Button icon="headphones" label="Play a song" onclick={skip} /><Button icon="bell" label="Send a note" onclick={tell} /></Stack></Stack></Hero>{/snippet}
{#snippet content()}
  <Page hero={lead}>
    <Section title="Carry on">{#each titles.slice(4) as one (one.id)}<Media shape="wide" art={one.wide} name={one.name} />{/each}</Section>
    <Section title="New to you">{#each titles.slice(1) as one (one.id)}<Media art={one.tall} name={one.name} />{/each}</Section>
  </Page>
{/snippet}

{#snippet bar()}
  <Bar leave={hub ? rest : wide} shown={!said && !over}>{#snippet start()}<Surface material="glass" shape="round"><Icon name="search" /><Text quiet>Search</Text></Surface>{/snippet}</Bar>
{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub} />{/snippet}

{#snippet side()}
  <Side label="Your hub" open={hub} covered={who}>
    {#snippet header()}
      <Switcher {people} bind:value={me} bind:open={who} {unlock} bind:status {statuses} leave={reach}>
        <Cells><Cell icon="friends" label="Manage profiles" opens onclick={none} /><Cell icon="logout" label="Log out" onclick={none} /></Cells>
      </Switcher>
    {/snippet}
    <Stack gap="nest">
      {#if playing}<Surface size="row" nest><Note note={{ id: playing.id, title: playing.title, line: playing.line ?? 'Playing', art: playing.art, done: playing.at / playing.length, actions: [
        { text: playing.paused ? 'Play' : 'Pause', icon: playing.paused ? 'play' : 'pause', run: play }, { text: 'Stop', icon: 'stop', run: stop }] }} /></Surface>{/if}
      {#each { length: 12 }, row (row)}<Surface size="row" />{/each}
    </Stack>
  </Side>
{/snippet}

{#snippet pill()}
  <Player {playing} shown={!hub} bind:width={wide} bind:over onplay={play} onskip={skip} onstop={stop} onseek={(at) => change({ at })}>
    <Pill {notes} onleave={(note) => { notes = notes.filter(({ id }) => id !== note.id); }} label="Your hub" pressed={hub} onclick={flip} bind:width={rest} bind:reach bind:over={said}>
      {#snippet beside()}
        <Button bare icon="bell" label="Activity" connected={!hub} onclick={none} />
        <Button bare icon="settings" label="Settings" connected={!hub} onclick={none} />
      {/snippet}
      <Media size="control" shape="circle" art={people.find(({ id }) => id === me)?.face} name="" /><Swap fit what={hub ? 'close' : 'left'}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap>
    </Pill>
  </Player>
{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} />
<FrameRate />
