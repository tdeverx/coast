<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { name: 'Saltglass' }, same: ['as'], more: [{ title: 'name', all: { 'A long one': { name: 'The Lighthouse Keeper’s Almanac of Lost Ships' }, 'The longest': { name: 'A Complete and Unabridged History of Every Harbour Between Winterkeep and the Amber Coast, as Told by Its Gulls' } } }] };
</script>
<script lang="ts">
  import { Title } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Title {...options} />
