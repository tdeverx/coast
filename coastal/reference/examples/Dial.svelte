<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = {};
</script>
<script lang="ts">
  import { Dial } from '../../index';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let at = $state(1);
</script>

<Dial label="Radio" stations={titles.map(({ id, name, wide }) => ({ id, name, line: 'You know every word', art: wide }))} bind:at />
