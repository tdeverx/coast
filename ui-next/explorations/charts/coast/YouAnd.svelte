<script lang="ts">
  import Card from './Card.svelte'; import Between from '../kit/Between.svelte'; import { Scrub } from '../kit/scrub.svelte'; import SegmentedControl from '../../../components/SegmentedControl.svelte'; import { people } from '../../shared/data'; import { genres } from './data'; import type { Amount } from './media';
  let { amount = 'normal' }: { amount?: Amount } = $props(); const scrub = new Scrub(); let who = $state('mira'), sort = $state('near');
  const them = $derived(people[who]), base = $derived(genres[who].slice(0, amount === 'little' ? 2 : amount === 'none' ? 0 : 7).map(([name, a, b]) => ({ id: name, name, a, b }))), lines = $derived([...base].sort((x, y) => (Math.abs(x.a - x.b) - Math.abs(y.a - y.b)) * (sort === 'near' ? 1 : -1))), at = $derived(scrub.at), l = $derived(at === null ? null : lines[at]);
  const say = (v: { a: number; b: number }) => { const d = v.a - v.b; return Math.abs(d) < 8 ? 'You feel the same' : `${d > 0 ? 'You like' : `${them.name} likes`} it ${Math.abs(d) > 35 ? 'far' : 'a bit'} more`; };
</script>
<Card title={`You and ${them.name}`} value={l ? l.name : `${them.taste}%`} note={l ? say(l) : amount === 'little' ? 'match so far, from 2 genres' : 'match, from what you both rate and finish'} empty={amount === 'none' ? 'Rate a few things and see where you meet' : undefined} ranges={['mira', 'ana', 'oskar'].map(v => ({ value: v, label: people[v].name }))} bind:range={who} table={{ head: ['', 'You', them.name], rows: lines.map(x => [x.name, x.a, x.b]) }}>
  <Between {lines} faceA={people.morgan.face} faceB={them.face} ends={['Not for me', 'Love it']} {scrub} label="Taste by genre" {say} />
  {#snippet foot()}<div><SegmentedControl options={[{ value: 'near', label: 'Where you meet' }, { value: 'far', label: 'Where you clash' }]} bind:value={sort} label="Order" /></div>{/snippet}
</Card>
