<script module lang="ts">
  import type { About as Shows } from '../examples';
  import { ferry } from '../made-up';
  const story = 'The last boat of the season leaves with four people on it and a dog nobody owns. By the time the fog comes down, one of them has been counted twice.';
  const facts = [
    { icon: 'sparkle', label: 'Match', value: '87%', onclick: () => {} }, { icon: 'calendar', label: 'Released', value: '4 October 2024' }, { icon: 'globe', label: 'Language', value: 'Japanese' },
    { icon: 'film', label: 'Studio', value: 'Low Tide', href: '#About' }, { icon: 'layers', label: 'Genre', value: 'Documentary', href: '#About' }, { icon: 'hd', label: 'Your copy', value: '4K' },
  ];
  export const about: Shows = {
    wide: true,
    base: { story, facts, art: ferry.wide, said: ['A match because you love ', { text: 'mystery', href: '#About' }, ' and like ', { text: 'Low Tide', href: '#About' }, '. Against it, you dislike ', { text: 'fog' }, '.'] },
    more: [{ title: 'What is there', all: { 'Without a picture': { art: undefined }, 'One fact': { facts: facts.slice(0, 1) }, 'Five facts': { facts: facts.slice(0, 5) }, 'Only facts': { story: undefined, said: [], art: undefined }, 'Only a story': { facts: [], said: [], art: undefined } } }],
  };
</script>
<script lang="ts">
  import { About } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<About {...options} />
