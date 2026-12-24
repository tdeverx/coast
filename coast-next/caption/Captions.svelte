<!-- Caption, and the note it shares with everything else. The rows on the page and the caption are the same content. -->
<script lang="ts">
  import { Bar, Caption, Dock, Edge, Frame, Hero, Icon, Media, Note, Page, Section, Side, Stack, Stage, Surface, Text, type NoteContent } from '../../coastal';
  import { film, hero } from '../for-you/media';
  import { groups, week, type Kind } from './kinds';
  import { Talk } from './talk.svelte';

  const talk = new Talk(), on = $state({ hub: false, player: false, film: false });
  let room = $state(0), stands = $state(0), said = $state<NoteContent>();
  $effect(() => () => talk.stop());
  /** As a row it says the same, and pressing it says it as a caption. */
  const row = (kind: Kind): NoteContent => ({ ...talk.note(kind), open: () => talk.say(kind, shore) });
</script>

{#snippet shore()}<Stack across gap="tight">{#each week as day (day.id)}<Media size="control" shape="circle" art={day.wide} name="" />{/each}</Stack>{/snippet}

{#snippet lead()}
  <Hero art={hero.wide}><Stack gap="nest"><Text as="h1" role="hero">Caption</Text><Text quiet>Press a row to say it. Every row is the same note.</Text></Stack></Hero>
{/snippet}

{#snippet content()}
  <Page hero={lead}>
    {#each groups as group (group.title)}
      <Section title={group.title} list>{#each group.kinds as kind (kind.note.id)}<Surface size="row" nest><Note note={row(kind)} /></Surface>{/each}</Section>
    {/each}
  </Page>
{/snippet}

{#snippet stage()}<Stage art={film.wide} />{/snippet}

{#snippet bar()}
  <Bar leave={room}>
    {#snippet start()}
      <Stack across gap="nest">
        <Surface material="glass" shape="round" pressed={on.film} onclick={() => { on.film = !on.film; if (on.film) talk.say(groups[0].kinds[0]); }}><Icon name={on.film ? 'close' : 'film'} /><Text>Film</Text></Surface>
        <Surface material="glass" shape="round" pressed={on.player} onclick={() => (on.player = !on.player)}><Icon name={on.player ? 'close' : 'play'} /><Text>Player</Text></Surface>
      </Stack>
    {/snippet}
  </Bar>
{/snippet}

{#snippet blur()}
  <Edge at="bottom" shade shown={!!said} above={on.player} {stands} art={said?.art} />
  <Edge at="right" shade shown={on.hub} />
{/snippet}

{#snippet hub()}
  <Side label="Your hub" open={on.hub}><Stack gap="nest">{#each { length: 14 }, blank (blank)}<Surface size="row" />{/each}</Stack></Side>
{/snippet}

{#snippet pill()}
  <Bar bind:width={room}>
    {#snippet end()}<Surface material="glass" shape="round" nest label="Your hub" pressed={on.hub} onclick={() => (on.hub = !on.hub)}><Surface shape="circle" /><Icon name={on.hub ? 'close' : 'left'} /></Surface>{/snippet}
  </Bar>
{/snippet}

{#snippet player()}<Dock at="bottom" wide><Surface material="glass" size="row"><Text>Player</Text></Surface></Dock>{/snippet}

{#snippet toast()}<Caption notes={talk.notes} above={on.player} aside={on.hub} onleave={talk.leave} bind:saying={said} bind:stands />{/snippet}

<Frame {content} stage={on.film ? stage : undefined} {bar} {blur} {hub} {pill} player={on.player ? player : undefined} {toast} />
