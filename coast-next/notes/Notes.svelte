<!-- The pill, Caption, and the note they share with everything else. The rows on the page are that same note. -->
<script lang="ts">
  import { Bar, Caption, Dock, Edge, Frame, Hero, Icon, Media, Note, Page, Section, Stack, Stage, Surface, Swap, Text, type NoteContent } from '../../coastal';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import { film, hero } from '../for-you/media';
  import { groups, week, type Kind } from './kinds';
  import { Talk } from './talk.svelte';

  const talk = new Talk(), hub = new Hub(), on = $state({ player: false, film: false });
  // As it suits: Caption for what cannot wait or is worth a moment, the pill for the rest.
  let way = $state<'both' | 'pill' | 'caption'>('both');
  const loud = (note: NoteContent) => way === 'caption' || (way === 'both' && (on.film || (note.id === 'party' && hub.history.answered !== note.id) || !!note.own));
  // What you did yourself is said, but not kept in Activity.
  const mine = groups.find(({ title }) => title === 'Something you did')!.kinds;
  const say = (kind: Kind) => (mine.includes(kind) ? talk.say(kind) : hub.history.say(kind.note.id));
  const notes = $derived([...talk.notes, ...hub.history.notes.map((note) => (note.id === 'award' ? { ...note, own: shore } : note))]);
  const leave = (note: NoteContent) => { talk.leave(note); hub.history.leave(note); };
  let stands = $state(0), said = $state<NoteContent>();
  $effect(() => () => { talk.stop(); hub.stop(); });
  /** As a row it says the same, and pressing it says it as a caption. */
  const row = (kind: Kind): NoteContent => ({ ...talk.note(kind), open: () => say(kind) });
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && hub.open) hub.out(); }} />

{#snippet shore()}<Stack across gap="tight">{#each week as day (day.id)}<Media size="control" shape="circle" art={day.wide} name="" />{/each}</Stack>{/snippet}

{#snippet lead()}
  <Hero art={hero.wide}><Stack gap="nest"><Text as="h1" role="hero">Notes</Text><Text quiet>Press a row to say it</Text></Stack></Hero>
{/snippet}

{#snippet content()}
  <Page hero={lead}>
    <Section title="Say it with" list>
      <Surface shape="round" pressed={way === 'both'} onclick={() => (way = 'both')}><Text>What suits it</Text></Surface>
      <Surface shape="round" pressed={way === 'pill'} onclick={() => (way = 'pill')}><Text>Pill</Text></Surface>
      <Surface shape="round" pressed={way === 'caption'} onclick={() => (way = 'caption')}><Text>Caption</Text></Surface>
    </Section>
    {#each groups as group (group.title)}
      <Section title={group.title} list>{#each group.kinds as kind (kind.note.id)}<Surface size="row" nest><Note note={row(kind)} /></Surface>{/each}</Section>
    {/each}
  </Page>
{/snippet}

{#snippet stage()}<Stage art={film.wide} />{/snippet}

{#snippet bar()}
  <Bar leave={hub.open ? hub.rest : hub.room} shown={!hub.over}>
    {#snippet start()}
      <Stack across>
        <Surface material="glass" shape="round" pressed={on.film} onclick={() => { on.film = !on.film; if (on.film) say(groups[0].kinds[0]); }}><Swap what={on.film ? 'close' : 'film'}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap><Text>Film</Text></Surface>
        <Surface material="glass" shape="round" pressed={on.player} onclick={() => (on.player = !on.player)}><Swap what={on.player ? 'close' : 'play'}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap><Text>Player</Text></Surface>
      </Stack>
    {/snippet}
  </Bar>
{/snippet}

{#snippet blur()}
  <Edge at="bottom" by="focus" shade shown={!!said} above={on.player} {stands} art={said?.art} />
  <Edge at="right" shade shown={hub.open} />
{/snippet}

{#snippet side()}<HubSide {hub} />{/snippet}
{#snippet pill()}<HubPill {hub} notes={notes.filter((note) => !loud(note))} onleave={leave} />{/snippet}

{#snippet player()}<Dock at="bottom" wide><Surface material="glass" size="row"><Text>Player</Text></Surface></Dock>{/snippet}

{#snippet toast()}<Caption notes={notes.filter(loud)} above={on.player} aside={hub.open} onleave={leave} bind:saying={said} bind:stands />{/snippet}

<Frame {content} stage={on.film ? stage : undefined} {bar} {blur} hub={side} {pill} player={on.player ? player : undefined} {toast} />
