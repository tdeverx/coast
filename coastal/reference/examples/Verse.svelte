<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { size: 'long' } };
</script>
<script lang="ts">
  import { Verse } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let at = $state(7);
  const lines = ['Morning on the slow harbour', 'Nobody is up but the gulls and me', 'I left a light on in the window', 'In case you came in from the sea', 'And the boats all lean together', 'Like they’re sharing something low'].map((text, i) => ({ at: i * 6, text }));
</script>

<Verse label="Slow Harbour" {lines} {at} size={options.size} onseek={(to) => (at = to)} />
