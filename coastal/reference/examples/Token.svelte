<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { name: 'space-section', as: 'length' }, same: ['as'], more: [{ title: 'as', all: { length: {}, corner: { as: 'corner', name: 'radius' }, colour: { as: 'colour', name: 'info' }, share: { as: 'share', name: 'opacity-shade' } } }] };
</script>
<script lang="ts">
  import Token from '../../tools/Token.svelte';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Token {...options} />
