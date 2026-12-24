<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { label: 'Your rating', value: 3.5 }, range: { value: [0, 5, 0.5] }, more: [{ title: 'value', all: { '0 of 5': { value: 0 }, '2 of 5': { value: 2 }, '4.5 of 5': { value: 4.5 }, '5 of 5': { value: 5 } } }] };
</script>
<script lang="ts">
  import { Rating } from '../../index';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

<Rating {...options} bind:value={() => options.value, (value) => change('value', value)} />
