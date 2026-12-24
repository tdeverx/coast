<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { play: true }, same: ['wait', 'play', 'sound'], more: [{ title: 'part', all: { 'With its black bars': { whole: true } } }] };
</script>
<script lang="ts">
  import { Trailer } from '../../index';
  import Plate from '../../tools/Plate.svelte';
  import { saltglass, trailer } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const { whole, ...rest } = $derived(options);
  let round = $state(0);
</script>

<Plate art={saltglass.wide}>{#key round}<Trailer src={trailer.src} part={whole ? undefined : trailer.part} {...rest} onend={() => (round += 1)} />{/key}</Plate>
