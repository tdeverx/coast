<script module lang="ts">
  import { ferry, saltglass } from '../made-up';
  import type { About } from '../examples';
  const on = (i: number) => [ferry, saltglass].slice(0, i % 3).map(({ name, wide, tall }) => ({ id: `${name} ${i}`, name, line: '20:00', wide, tall }));
  const all = (from: number, many: number) => Array.from({ length: many }, (_, i) => ({ id: `${from + i}`, name: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i % 7]!, number: ((from + i - 1) % 31) + 1, says: `${((from + i - 1) % 31) + 1} January`, today: i === 3, aside: from + i > 31, on: on(i) }));
  export const about: About = { screen: true, base: { label: 'January', days: all(1, 35) }, more: [{ title: 'days', all: { Month: {}, Week: { days: all(4, 7) } } }] };
</script>
<script lang="ts">
  import { Days, Frame } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

{#snippet content()}<Days label="January" days={[]} onday={() => {}} onopen={() => {}} {...options} />{/snippet}
<Frame {content} />
