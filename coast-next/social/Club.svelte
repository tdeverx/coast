<!-- A few friends who watch one thing after another together: what is next, how far everyone is, what they say, and what is on the shelf. -->
<script lang="ts">
  import { Card, Rows, Section, Stub, type NoteContent } from '../../coastal';
  import Title from '../card/Title.svelte';
  import { face, faces, talks } from './feed';
  import type { Does } from './ideas';
  import { card, pick, one, wideOf } from './pool';
  import Round from './Round.svelte';
  import type { Told } from './told.svelte';
  let { does, told }: { does: Does; told: Told } = $props();
  const now = one('lanterns', 1), shelf = pick(['black-mirror', 'agatha-all-along', 'mayfair-witches', 'raised-by-wolves', 'the-passage', 'snowfall']), before = pick(['loki', 'the-gilded-age', 'cyberpunk-edgerunners', 'game-of-thrones', 'archer']);
  const far = [['Joss', 6], ['Devi', 6], ['Mira', 7], ['Morgan', 3], ['Wren', 2]] as const;
  const notes = far.map(([name, at]): NoteContent => ({ id: name, title: name === 'Morgan' ? 'You' : name, line: `Episode ${at} of 8`, faces: [face(name)], art: wideOf(now), done: at / 8, open: name === 'Morgan' ? () => does.open(now.id) : () => does.meet(name) }));
  const day = new Date(Date.now() + 6 * 86_400_000).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
</script>

<Section title="The next evening" ><Stub day={`${day}, 20:30`} line="Episodes 4 and 5" faces={faces('Joss', 'Devi', 'Mira', 'Wren')} art={wideOf(now)} onclick={() => does.open(now.id)}><Card shape="wide" caption="inside" name={now.name} line="Over at 22:20" art={wideOf(now)} onclick={() => does.open(now.id)} /></Stub></Section>
<Section title="How far everyone is" list>{#each notes as note (note.id)}<Rows label={`Where ${note.title} is`} notes={[note]} />{/each}</Section>
<Round talk={talks[0]!} {does} {told} />
<Section title="On the shelf" steps>{#each shelf as title, i (title.id)}<Title caption title={card(title, `${5 - Math.min(i, 4)} want this next`)} onopen={() => does.open(title.id)} />{/each}</Section>
<Section title="Done together" steps>{#each before as title, i (title.id)}<Title caption title={card(title, `${[4.6, 3.9, 4.8, 4.1, 3.5][i]} stars between you`)} onopen={() => does.open(title.id)} />{/each}</Section>
