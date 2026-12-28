<!-- The parties that are planned, each a ticket. -->
<script lang="ts">
  import { Card, Section, Stub } from '../../coastal';
  import { faces } from './feed';
  import type { Does } from './ideas';
  import type { Title } from '../search/brain/library';
  import { one, pick, lengthOf, wideOf } from './pool';
  let { does, clubs = false }: { does: Does; /** With the evenings of your clubs between them. */ clubs?: boolean } = $props();
  const ahead = (days: number) => { const day = new Date(Date.now() + days * 86_400_000); return day.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); };
  type Plan = { title: Title; days: number; at: string; line: string; who: string[]; club?: boolean };
  const [island, rings, arena] = pick(['forgotten-island', 'the-lord-of-the-rings-the-fellowship-of-the-ring', 'gladiator']) as [Title, Title, Title];
  const plans = $derived<Plan[]>([
    { title: island, days: 1, at: '20:00', line: 'Over at 21:52', who: ['Mira', 'Joss', 'Ana'] }, { title: rings, days: 3, at: '19:30', line: 'Theo asks you along', who: ['Theo', 'Wren'] },
    ...(clubs ? [{ title: one('lanterns', 1), days: 6, at: '20:30', line: 'The Sunday Scaries', who: ['Joss', 'Devi', 'Mira', 'Wren'], club: true }] : []), { title: arena, days: 8, at: '21:00', line: 'Over at 23:35', who: ['Devi', 'Joss', 'Noor', 'Mira'] },
  ]);
</script>

<Section title="Planned together" steps>{#each plans as { title, days, at, line, who, club } (title.id)}{@const open = () => (club ? does.club() : does.open(title.id))}<Stub day={`${ahead(days)}, ${at}`} {line} faces={faces(...who)} art={wideOf(title)} onclick={open}><Card shape="wide" caption="inside" name={title.name} line={club ? 'Episodes 4 and 5' : lengthOf(title)} art={wideOf(title)} onclick={open} /></Stub>{/each}</Section>
