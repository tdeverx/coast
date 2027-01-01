<script module lang="ts">
  import { titles } from '../made-up';
  import type { About } from '../examples';
  export const about: About = {
    base: { shape: 'poster', name: 'Saltglass' }, with: { line: { caption: true }, leads: { shape: 'wide', size: 'large', line: 'Movie, 2026, 1 h 52 min, 12A' }, size: { shape: 'wide', line: 'Movie, 2026, 1 h 52 min, 12A' }, wall: { shape: 'wide', size: 'large', name: 'The Sunday club', wall: titles.map(({ tall }) => tall) } },
    more: [{ title: 'badges', all: { 'In every corner': { shape: 'wide', says: ['left', 'saved', 'rating', 'friends'] }, 'Too little room': { says: ['match', 'friends'] }, 'How it went': { says: ['ready'] }, None: { says: [] } } }, { title: 'badges open', all: { 'What is behind them': {}, Nothing: { still: true } } }, { title: 'art', all: { 'Without one': { bare: true } } }],
  };
</script>
<script lang="ts">
  import { Card, Cell, Rating, type CardBadge } from '../../index';
  import { june, morgan, rowan, saltglass, sol } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const every: CardBadge[] = [
    { id: 'left', label: '38 min left' }, { id: 'ready', label: 'Ready', icon: 'checkCircle', tone: 'success' }, { id: 'saved', label: 'On your list', icon: 'bookmark', on: true, bare: true },
    { id: 'rating', label: '4.5', icon: 'star', on: true }, { id: 'match', label: 'For you', icon: 'sparkle', bare: 'tight', lit: true },
    { id: 'friends', label: 'June, Rowan and Sol', faces: [june, rowan, sol].map(({ name, face }) => ({ name, art: face })) },
  ];
  const all = $derived(every.map((badge) => ({ ...badge, menu: still ? undefined : behind })));
  const { still = false, says = ['rating', 'friends'], bare, ...rest } = $derived(options);
  const art = $derived(bare ? undefined : options.shape === 'circle' ? morgan.face : options.shape === 'poster' ? saltglass.tall : saltglass.wide);
</script>

{#snippet behind()}<Cell icon="star" label="Your rating"><Rating value={4.5} /></Cell>{/snippet}
{#snippet menu()}<Cell icon="play" label="Play" onclick={() => {}} /><Cell icon="share" label="Share" onclick={() => {}} />{/snippet}
<Card corners={{ 'top-left': ['left', 'ready'], 'top-right': ['saved'], 'bottom-left': ['rating', 'match'], 'bottom-right': ['friends'] }} badges={all.filter(({ id }) => says.includes(id))}
  action={{ icon: 'play', label: 'Play', onclick: () => {} }} {menu} onclick={() => {}} {...rest} {art} />
