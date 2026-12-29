<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { title: 'Your week', number: '9h 42m', word: 'This week' } };
</script>
<script lang="ts">
  import { Bars, Widget } from '../../index';
  import { days } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Widget {...{ title: '', number: '', word: '', ...options }}><Bars label="Your week" bars={days} /></Widget>
