<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = {};
</script>
<script lang="ts">
  import { Hero } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Hero place="across" titles={[{ id: 'wall', name: 'Harbour Light', facts: ['Studio'], wall: options.arts ?? titles.map(({ tall }) => tall) }]} />
