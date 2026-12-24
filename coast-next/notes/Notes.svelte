<!-- The pill, Caption, and the note they share with everything else. The rows on the page are that same note. -->
<script lang="ts">
  import { Bar, Caption, Dock, Edge, Frame, Hero, Icon, Media, Note, Page, Pill, Section, Side, Stack, Stage, Surface, Swap, Text, clock, type NoteContent } from '../../coastal';
  import { film, hero } from '../for-you/media';
  import { groups, week, type Kind } from './kinds';
  import { Talk } from './talk.svelte';

  const talk = new Talk(), on = $state({ hub: false, player: false, film: false });
  // As it suits: Caption for what cannot wait or is worth a moment, the pill for the rest.
  let way = $state<'both' | 'pill' | 'caption'>('both');
  const loud = (note: NoteContent) => way === 'caption' || (way === 'both' && (on.film || (note.id === 'party' && talk.answered !== note.id) || !!note.own));
  const aloud = $derived(talk.notes.filter(loud)), quiet = $derived(talk.notes.filter((note) => !loud(note)));
  const invite = $derived(talk.waiting);
  let room = $state(0), over = $state(false), stands = $state(0), said = $state<NoteContent>();
  $effect(() => () => talk.stop());
  /** As a row it says the same, and pressing it says it as a caption. */
  const row = (kind: Kind): NoteContent => ({ ...talk.note(kind), open: () => talk.say(kind, shore) });
</script>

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
  <Bar leave={room} shown={!over}>
    {#snippet start()}
      <Stack across gap="nest">
        <Surface material="glass" shape="round" pressed={on.film} onclick={() => { on.film = !on.film; if (on.film) talk.say(groups[0].kinds[0]); }}><Swap what={on.film ? 'close' : 'film'}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap><Text>Film</Text></Surface>
        <Surface material="glass" shape="round" pressed={on.player} onclick={() => (on.player = !on.player)}><Swap what={on.player ? 'close' : 'play'}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap><Text>Player</Text></Surface>
      </Stack>
    {/snippet}
  </Bar>
{/snippet}

{#snippet blur()}
  <Edge at="bottom" by="focus" shade shown={!!said} above={on.player} {stands} art={said?.art} />
  <Edge at="right" shade shown={on.hub} />
{/snippet}

{#snippet hub()}
  <Side label="Your hub" open={on.hub}><Stack gap="nest">{#each { length: 14 }, blank (blank)}<Surface size="row" />{/each}</Stack></Side>
{/snippet}

{#snippet pill()}
  <Pill notes={quiet} activity={invite} onleave={talk.leave} label="Your hub" pressed={on.hub} onclick={() => (on.hub = !on.hub)} bind:width={room} bind:over>
    <Swap id={invite?.id ?? 'you'} what={invite ?? 'you'} fit>{#snippet children(what)}{#if typeof what === 'string'}<Surface shape="circle" />{:else}<Stack across gap="nest"><Media size="control" shape="circle" art={what.faces?.[0].art} name="" /><Text counts>{clock(what.left ?? 0)}</Text></Stack>{/if}{/snippet}</Swap>
    <Swap fit what={on.hub ? 'close' : 'left'}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap>
  </Pill>
{/snippet}

{#snippet player()}<Dock at="bottom" wide><Surface material="glass" size="row"><Text>Player</Text></Surface></Dock>{/snippet}

{#snippet toast()}<Caption notes={aloud} above={on.player} aside={on.hub} onleave={talk.leave} bind:saying={said} bind:stands />{/snippet}

<Frame {content} stage={on.film ? stage : undefined} {bar} {blur} {hub} {pill} player={on.player ? player : undefined} {toast} />
