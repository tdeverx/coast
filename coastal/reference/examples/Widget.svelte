<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { name: 'This week', says: '9h 40m', note: 'this week' }, range: { at: [9, 15, 1] } };
</script>
<script lang="ts">
  import { Bars, Widget } from '../../charts';
  import { bars } from '../made-up-days';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Widget {...options}><Bars {bars} on={options.at} /></Widget>
