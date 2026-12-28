<!-- The parties that are planned, each a ticket. -->
<script lang="ts">
  import { Card, Section, Stub } from '../../coastal';
  import { faces } from './feed';
  import type { Does } from './ideas';
  import { pick, lengthOf, wideOf } from './pool';
  let { does }: { does: Does } = $props();
  const ahead = (days: number) => { const day = new Date(Date.now() + days * 86_400_000); return day.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); };
  const who = [['Mira', 'Joss', 'Ana'], ['Theo', 'Wren'], ['Devi', 'Joss', 'Noor', 'Mira']], times = ['20:00', '19:30', '21:00'], over = ['21:52', '22:28', '22:38'];
  const plans = pick(['forgotten-island', 'the-lord-of-the-rings-the-fellowship-of-the-ring', 'gladiator']);
</script>

<Section title="Planned together" steps>{#each plans as title, i (title.id)}<Stub day={`${ahead([1, 3, 8][i]!)}, ${times[i]}`} line={i === 1 ? 'Theo asks you along' : `Over at ${over[i]}`} faces={faces(...who[i]!)} art={wideOf(title)} onclick={() => does.open(title.id)}><Card shape="wide" caption="inside" name={title.name} line={lengthOf(title)} art={wideOf(title)} onclick={() => does.open(title.id)} /></Stub>{/each}</Section>
