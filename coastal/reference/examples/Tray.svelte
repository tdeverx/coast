<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true };
</script>
<script lang="ts">
  import { Stack } from '../../index';
  import { Nights, Tray, Widget } from '../../charts';
  import { days, today } from '../made-up-days';
  import { titles } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let picked: string | undefined = $state(), over: number | undefined = $state(), planned: { id: string; day: number }[] = $state.raw([]);
  const later = $derived(titles.map(({ id, name, tall }) => ({ id, name, art: tall })).filter(({ id }) => !planned.some((one) => one.id === id)));
  const week = $derived(days.slice(today, today + 7).map((day) => ({ ...day, things: [...planned.filter((one) => one.day === day.at).map(({ id }) => { const { name, tall } = titles.find((title) => title.id === id)!; return { id, name, art: tall, wait: true }; }), ...day.things] })));
  const plan = (id: string, day: number) => { planned = [...planned, { id, day }]; picked = undefined; };
</script>

<Stack>
  <Widget live name="Plan the week" says={picked ? 'Which night?' : 'This week'} note="drag one onto a night" onpress={(day) => { if (picked && day !== undefined) plan(picked, day); }}><Nights days={week} {over} ready={!!picked} /></Widget>
  <Tray {...options} label="Later" things={later} bind:picked bind:over ondrop={plan} />
</Stack>
