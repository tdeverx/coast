<!-- What there is to do with the people you know: the next evening, what is planned, what all of you want to see, and where you are nearly at the same place. -->
<script lang="ts">
  import { Button, Card, Rank, Section, Stub } from '../../coastal';
  import Title from '../card/Title.svelte';
  import { faces } from './feed';
  import type { Does } from './ideas';
  import Plans from './Plans.svelte';
  import { card, pick, tallOf, wideOf } from './pool';
  let { does, part }: { does: Does; /** One of them alone. */ part?: 'wanted' | 'nearly' | 'nights' } = $props();
  const wanted = pick(['wildwood', 'practical-magic', 'puss-in-boots', 'visionquest', 'casper', 'encanto', 'wonder-woman']).map((title, i) => ({ title, who: [['Mira', 'Ana', 'Theo', 'Wren'], ['Mira', 'Ana', 'Joss'], ['Theo', 'Devi', 'Noor'], ['Saskia', 'Joss'], ['Wren', 'Devi'], ['Ana', 'Theo'], ['Elio']][i]! }));
  const nearly = pick(['agatha-all-along', 'lanterns', 'the-gilded-age', 'black-mirror', 'cyberpunk-edgerunners']).map((title, i) => ({ title, who: ['Ana', 'Wren', 'Devi', 'Noor', 'Oskar'][i]!, line: ['Both at episode 2', 'Wren is 1 behind', 'You are 2 ahead', 'Both at season 3', 'Oskar is 1 behind'][i]! }));
  const nights = pick(['encanto', 'gladiator', 'practical-magic', 'monsters-inc', 'inside-out-2', 'hotel-transylvania']);
  const back = (days: number) => new Date(Date.now() - days * 86_400_000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
</script>

{#if !part}<Plans {does} />{/if}
{#snippet propose()}<Button material="none" icon="party" label="Plan an evening" onclick={() => does.open(wanted[0]!.title.id)} />{/snippet}
{#if !part || part === 'wanted'}<Section title="You all want to see this" end={propose} foot steps>{#each wanted as { title, who } (title.id)}<Rank as="votes" size={0.6 + who.length * 0.1} faces={faces(...who)}><Title title={card(title)} onopen={() => does.open(title.id)} /></Rank>{/each}</Section>{/if}
{#if !part || part === 'nearly'}<Section title="Nearly at the same place" steps>{#each nearly as { title, who, line } (title.id)}<Card shape="wide" caption name={title.name} {line} art={wideOf(title)} badges={[{ id: 'who', faces: faces(who), label: who }]} corners={{ 'top-left': ['who'] }} action={{ icon: 'party', label: `Watch on with ${who}`, onclick: () => does.meet(who) }} onclick={() => does.open(title.id)} />{/each}</Section>{/if}
{#if !part || part === 'nights'}<Section title="Evenings you had" steps>{#each nights as title, i (title.id)}<Stub day={back(5 + i * 11)} faces={faces(...[['Mira', 'Joss'], ['Theo', 'Devi', 'Wren'], ['Ana'], ['Mira', 'Noor'], ['Wren', 'Ana'], ['Joss']][i]!)} art={tallOf(title)}><Title title={card(title)} onopen={() => does.open(title.id)} /></Stub>{/each}</Section>{/if}
