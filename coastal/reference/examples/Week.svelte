<script module lang="ts">
  import { ferry, saltglass } from '../made-up';
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { month: 'January', art: ferry.wide, days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((name, i) => ({ id: name, name, number: i + 4, free: i % 3 > 0, art: i ? ferry.wide : saltglass.wide })) } };
</script>
<script lang="ts">
  import { Card, Week } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Week days={[]} {...options}>{#snippet children(id)}<Card shape="wide" name={id === 'Mon' ? saltglass.name : ferry.name} art={id === 'Mon' ? saltglass.wide : ferry.wide} caption line="20:00" onclick={() => {}} />{/snippet}</Week>
