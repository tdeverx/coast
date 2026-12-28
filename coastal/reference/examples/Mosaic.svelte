<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = {};
</script>
<script lang="ts">
  import { Mosaic } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let at = $state<number>();
</script>

<Mosaic art={titles[0]!.wide} pieces={['Early riser', 'Every key', 'Rooftops', 'Lights out', 'Collector', 'The long way round', 'Bookworm', 'No one saw'].map((name, i) => ({ name, line: `${70 - i * 8}% of players have it`, done: i % 3 !== 1 }))} bind:at />
