<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { turns: false } };
</script>
<script lang="ts">
  import { Vinyl } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let on = $state(1);
  const tracks = ['Slow Harbour', 'Gulls', 'Tin Roof', 'Lamp Oil', 'The Long Way', 'Low Water'].map((name, i) => ({ name, length: 150 + ((i * 47) % 110) }));
</script>

<Vinyl name="Slow Harbour" art={titles[3]!.wide} {tracks} {on} at={40} turns={options.turns} onpick={(track) => (on = track)} />
