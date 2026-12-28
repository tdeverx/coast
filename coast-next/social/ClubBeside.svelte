<!-- A club, made of what the social page is made of: its next evening, who is watching ahead, what they say, how far everyone is and what comes after. -->
<script lang="ts">
  import { Card, Rank, Rows, Section, Stub, type NoteContent } from '../../coastal';
  import Title from '../card/Title.svelte';
  import { face, faces, talks } from './feed';
  import type { Does } from './ideas';
  import { card, one, pick, wideOf } from './pool';
  import Round from './Round.svelte';
  import type { Told } from './told.svelte';
  let { does, told }: { does: Does; told: Told } = $props();
  const now = one('lanterns', 1), day = (days: number) => new Date(Date.now() + days * 86_400_000).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const evenings = [{ days: 6, line: 'Episodes 4 and 5', title: now }, { days: 13, line: 'A movie in between', title: one('the-mummy-returns', 2) }, { days: 20, line: 'The last three', title: now }];
  const far = [['Mira', 7], ['Joss', 6], ['Devi', 6], ['Morgan', 3], ['Wren', 2]] as const;
  const notes = far.map(([name, at]): NoteContent => ({ id: name, title: name === 'Morgan' ? 'You' : name, line: name === 'Mira' ? 'On episode 7 now' : `${at} of 8 episodes`, faces: [face(name, true)], done: at / 8, open: () => (name === 'Morgan' ? does.open(now.id) : does.meet(name)) }));
  const next = pick(['black-mirror', 'agatha-all-along', 'mayfair-witches', 'raised-by-wolves', 'the-passage', 'snowfall']).map((title, i) => ({ title, who: [['Mira', 'Devi', 'Wren', 'Joss'], ['Mira', 'Wren', 'Devi'], ['Wren', 'Devi'], ['Joss'], ['Devi'], ['Joss']][i]! }));
  const before = pick(['loki', 'the-gilded-age', 'cyberpunk-edgerunners', 'game-of-thrones', 'archer']);
</script>

<Section title="The next evenings" steps>{#each evenings as { days, line, title } (days)}<Stub day={`${day(days)}, 20:30`} {line} faces={faces('Joss', 'Devi', 'Mira', 'Wren')} art={wideOf(title)} onclick={() => does.open(title.id)}><Card shape="wide" caption="inside" name={title.name} {line} art={wideOf(title)} onclick={() => does.open(title.id)} /></Stub>{/each}</Section>
<Section title="How far everyone is" list>{#each notes as note (note.id)}<Rows label={`Where ${note.title} is`} notes={[note]} />{/each}</Section>
<Round talk={talks[0]!} {does} {told} />
<Section title="What comes after" foot steps>{#each next as { title, who } (title.id)}<Rank as="votes" size={0.6 + who.length * 0.1} faces={faces(...who)}><Title title={card(title)} onopen={() => does.open(title.id)} /></Rank>{/each}</Section>
<Section title="Done together" steps>{#each before as title, i (title.id)}<Rank place={[4.6, 3.9, 4.8, 4.1, 3.5][i]!} label="Stars" art={wideOf(title)}><Title title={card(title)} onopen={() => does.open(title.id)} /></Rank>{/each}</Section>
