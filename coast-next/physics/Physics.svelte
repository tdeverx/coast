<!-- The same pieces, small to large, with one switch between today's physics and what could replace it. -->
<script lang="ts">
  import { Button, Cell, Dock, Frame, Group, Icon, Media, Note, Page, Pill, Player, Section, Segmented, Slider, Stack, Stage, Surface, Switch, type NoteContent } from '../../coastal';
  import { film as behind, from } from '../for-you/media';
  import { people } from '../hub/people';
  import { film, Playback } from '../player/playback.svelte';
  import { take, type Take } from './take';
  import { together, type Doing } from './together';

  const playback = new Playback();
  playback.start(film);
  let now = $state<Take>('today');
  const choose = (to: string) => { take.now = now = to as Take; };
  let place = $state('watch'), next = $state(true), volume = $state(60), apart = $state(true), count = 0;
  let notes = $state.raw<NoteContent[]>([]);
  const rowan = people[1], morgan = people[0], none = () => {};
  const long: NoteContent = { id: 'long', title: 'Rowan wants to watch with you', line: 'Starts when you both are ready', faces: [{ name: rowan.name, art: rowan.face! }] };
  /** Two at once, so the second splits off below. */
  const tell = () => {
    count += 1;
    notes = [{ id: `a${count}`, title: 'Rowan joined your party', line: 'Night Ferry, starting soon', faces: [{ name: rowan.name, art: rowan.face! }], stays: 3 },
      { id: `b${count}`, title: 'Winterkeep is ready', line: 'Added to your library', art: from(0).find(({ id }) => id === 'winterkeep')!.wide, stays: 3 }];
  };

  let doing: string | undefined = $state(), stop = () => {}, timer: ReturnType<typeof setTimeout> | undefined;
  function all(what: Doing | 'split' | 'slide') {
    stop(); clearTimeout(timer);
    doing = what;
    const done = () => { doing = undefined; };
    if (what === 'split') { apart = false; tell(); timer = setTimeout(() => { apart = true; timer = setTimeout(done, 900); }, 900); }
    else if (what === 'slide') { place = { watch: 'listen', listen: 'read', read: 'watch' }[place]!; next = !next; timer = setTimeout(done, 900); }
    else stop = together(what, done);
  }
  const things = [['point', 'Hover'], ['press', 'Press'], ['pull', 'Pull'], ['knock', 'Bounce'], ['split', 'Split'], ['slide', 'Slide']] as const;
  const takes = [{ value: 'today', label: 'Today' }, { value: 'small', label: 'Small' }, { value: 'natural', label: 'Natural' }, { value: 'exact', label: 'Exact' }, { value: 'edges', label: 'Same edges' }, { value: 'shape', label: 'Same shape' }];
  $effect(() => () => { stop(); clearTimeout(timer); });
</script>

<svelte:window onkeydown={(event) => { const to = takes[Number(event.key) - 1]; if (to && !(event.target as Element).closest?.('input')) choose(to.value); }} />

{#snippet backdrop()}<Stage art={behind.wide} />{/snippet}

{#snippet content()}
  <Page>
    <Section title="Small">
      <Button size="small" label="4K" onclick={none} />
      <Button size="small" icon="star" label="Rate" onclick={none} />
      <Button bare icon="heart" label="Like" onclick={none} />
      <Button icon="plus" label="Add to list" onclick={none} />
      <Button size="large" icon="play" label="Play" onclick={none} />
    </Section>
    <Section title="Clear glass" list>
      <Segmented label="Place" bind:value={place} options={[{ value: 'watch', label: 'Watch', icon: 'film' }, { value: 'listen', label: 'Listen', icon: 'headphones' }, { value: 'read', label: 'Read', icon: 'book' }]} />
      <Surface material="glass" size="panel" nest="tight" interactive>
        <Cell icon="autoplay" label="Play the next one"><Switch bind:on={next} /></Cell>
        <Cell icon="volume" label="Volume" value={`${volume}%`}><Slider bind:value={volume} /></Cell>
        <Cell icon="download" label="Download" onclick={none} />
      </Surface>
    </Section>
    <Section title="Split and join" list>
      <Stack across>
        <Group gap="gap"><Button icon="save" label="Save" onclick={() => { apart = !apart; }} /><Button bare icon="close" label="Not now" connected={!apart} onclick={() => { apart = false; }} /></Group>
      </Stack>
      <Group gap="gap">
        <Surface material="glass" size="row" shape="pill" nest fit onclick={() => { apart = !apart; }}><Note note={long} /></Surface>
        <Surface material="glass" shape="circle" size="row" connected={!apart} label="Not now" onclick={() => { apart = false; }}><Icon name="close" /></Surface>
      </Group>
    </Section>
  </Page>
{/snippet}

{#snippet pill()}
  <Player playing={playback.playing} onplay={playback.flip} onskip={playback.skip} onstop={playback.stop} onseek={playback.seek}>
    <Pill {notes} onleave={(note) => { notes = notes.filter(({ id }) => id !== note.id); }} label="Send a note" onclick={tell}>
      <Media size="control" shape="circle" art={morgan.face} name="" /><Icon name="bell" />
    </Pill>
  </Player>
{/snippet}

{#snippet player()}
  <Dock at="bottom"><Stack gap="nest">
    <Stack across spread gap="tight">{#each things as [what, label] (what)}<Button size="small" {label} pressed={doing === what} onclick={() => all(what)} />{/each}</Stack>
    <Segmented label="Physics" value={now} options={takes} onchange={choose} />
  </Stack></Dock>
{/snippet}

<Frame {backdrop} {content} {pill} {player} />
