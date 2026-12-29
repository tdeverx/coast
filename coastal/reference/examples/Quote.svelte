<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = {
    base: { words: 'Went in for the jokes, left thinking about it for a week. The last half hour is perfect, and I would watch all of it again tomorrow just to see how they got there.', stars: 4.5 },
    more: [
      { title: 'What stands over the words', all: { Stars: { stars: 4.5 }, 'A verdict': { stars: undefined, verdict: { label: 'Recommended', good: true } }, 'A minute': { stars: undefined, over: '19 min' } } },
      { title: 'score', all: { 'A number': { score: '94%', line: '12,408 reviews' } } },
    ],
  };
</script>
<script lang="ts">
  import { Quote } from '../../index';
  import type { Shown } from '../examples';
  import { june } from '../made-up';
  let { options }: Shown = $props();
</script>

<Quote from={june} onclick={() => {}} {...options} />
