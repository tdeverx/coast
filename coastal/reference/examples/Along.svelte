<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { id: 'night-ferry', name: 'Night Ferry', line: 'Fog', at: '28:30', rest: '−1:25:30', ends: 'Over at 23:40' } };
</script>
<script lang="ts">
  import { Along, Scrubber } from '../../index';
  import { film } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Along {...options}><Scrubber tall label={film.title} at={film.at} length={film.length} chapters={film.chapters} onseek={() => {}} /></Along>
