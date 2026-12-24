<!-- Every way a line can start and end, in every piece that has lines, beside the hub. -->
<script lang="ts">
  import { Button, Cell, Cells, Hero, Icon, Media, Note, Page, Section, Segmented, Stack, Surface, Text, type NoteContent } from '../../coastal';
  import Spaces from '../../coastal/tools/Spaces.svelte';
  import { from } from '../for-you/media';
  import { people } from '../hub/people';
  import Hub from '../hub/Hub.svelte';

  const art = from(3)[0], none = () => {};
  const roomy = matchMedia('(min-width: 1100px)').matches;
  const face = (name: string) => ({ name, art: people.find((person) => person.name === name)!.face! });
  let place = $state('watch'), quality = $state('auto'), measured = $state(false), left = $state(252);
  $effect(() => { const count = setInterval(() => (left = left > 1 ? left - 1 : 252), 1000); return () => clearInterval(count); });
  const notes = $derived<NoteContent[]>([
    { id: 'words', faces: [face('June')], title: 'June is watching Low Sun', line: 'Second time this week' },
    { id: 'time', faces: [face('Rowan'), face('Sol')], title: 'Rowan saved you a seat', line: 'Night Ferry, with Sol', left },
    { id: 'icon', icon: 'check', title: 'Saved to your list' },
    { id: 'answer', faces: [face('Pip')], title: 'Pip wants to be friends', line: 'Knows June', actions: [{ text: 'Accept', icon: 'check', run: none }, { text: 'Decline', icon: 'close', run: none }] },
    { id: 'undo', art: art.wide, title: 'Marked as watched', line: art.name, actions: [{ text: 'Undo', run: none }] },
    { id: 'plain', title: 'You are offline' },
  ]);
</script>

<!-- Before and after stand on one page (compare.html), which keeps the two at the same place and says when to measure. -->
<svelte:window onkeydown={(event) => { if (event.key === 'm') measured = !measured; }} onscroll={() => parent.postMessage({ at: scrollY }, '*')}
  onmessage={({ data }) => { if (typeof data?.measured === 'boolean') measured = data.measured; if (typeof data?.at === 'number') scrollTo(0, data.at); }} />

{#snippet lead()}
  <Hero art={art.wide}>
    <Stack>
      <Text as="h1" role="hero">{art.name}</Text>
      <Stack across>
        <Button icon="play" label="Play" onclick={none} />
        <Button label="Trailer" onclick={none} />
        <Button bare icon="heart" label="Like" onclick={none} />
      </Stack>
    </Stack>
  </Hero>
{/snippet}

{#snippet said(note: NoteContent)}<Surface material="glass" shape="round" size="row" nest fit><Note {note} more={note.id === 'plain' ? 2 : 0} /></Surface>{/snippet}

{#snippet page()}
  <Page hero={lead}>
    <Section title="Notes in the pill" list>
      <Stack>{#each notes.slice(0, 3) as note (note.id)}{@render said(note)}{/each}</Stack>
      <Stack>{#each notes.slice(3, 6) as note (note.id)}{@render said(note)}{/each}</Stack>
    </Section>
    <Section title="Cells" list>
      <Cells>
        <Cell icon="moon" label="Sleep timer" value="Off" onclick={none} />
        <Cell icon="subtitles" label="Subtitles" value="English" opens onclick={none} />
        <Cell label="Automatic" pressed={quality === 'auto'} onclick={() => (quality = 'auto')} />
        <Cell label="High" pressed={quality === 'high'} onclick={() => (quality = 'high')} />
      </Cells>
      <Cells>
        <Cell icon="friends" label="Rowan" line="Wants to join">
          <Button bare material="fill" icon="check" label="Let them in" onclick={none} />
          <Button bare material="fill" icon="close" label="Not now" onclick={none} />
        </Cell>
        <Cell icon="download" label="Night Ferry" line="2 of 8 episodes" value="24%" onclick={none} />
        <Cell icon="film" label="Trailer"><Button material="fill" label="Watch" onclick={none} /></Cell>
      </Cells>
    </Section>
    <Section title="On one line" list>
      <Segmented label="Place" bind:value={place} options={[{ value: 'watch', label: 'Watch', icon: 'film' }, { value: 'listen', label: 'Listen', icon: 'headphones' }, { value: 'read', label: 'Read', icon: 'book' }]} />
      <Surface material="glass" size="row"><Icon name="headphones" /><Text>Low Sun</Text></Surface>
    </Section>
    <Section title="Carry on">{#each from(4) as title (title.id)}<Media shape="wide" art={title.wide} name={title.name} />{/each}</Section>
  </Page>
{/snippet}

<Hub {page} open={roomy} switching={roomy} />
{#if measured}<Spaces />{/if}
