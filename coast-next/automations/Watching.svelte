<!-- What sharing the bandwidth would give everyone as it is set now, for as many people as you like. -->
<script lang="ts">
  import { Cell, Cells, Slider } from '../../coastal';
  import { from } from '../for-you/media';
  import { people } from '../hub/people';
  import type { Automations } from './automations.svelte';
  import { habits } from './automations.svelte';
  import { share } from './share';
  import type { Step } from './steps';
  let { step, automations }: { step: Step; automations: Automations } = $props();
  const wants = [90, 18, 60, 8, 40], who = ['rowan', 'june', 'morgan', 'pip', 'sol'].map((id) => people.find((one) => one.id === id)!), titles = from(0);
  let many = $state(3);
  const watching = $derived(who.slice(0, many).map(({ id }, i) => ({ id, wants: wants[i], standing: automations.byHand[id] ?? habits.find((one) => one.id === id)?.level })));
  const gets = $derived(share(watching, { cap: +step.set.cap, most: +step.set.most, least: +step.set.least, split: `${step.set.split}`, full: `${step.set.full}` }));
  const words = (mbps: number) => (mbps ? `${mbps < 10 ? Math.round(mbps * 10) / 10 : Math.round(mbps)} Mbps` : 'Waits');
</script>

<Cells title="Try it">
  <Cell icon="friends" label="Watching" value={`${many}`}><Slider min={1} max={who.length} marks says={(value) => `${value} watching`} bind:value={many} /></Cell>
  {#each who as one, i (one.id)}<Cell art={one.face} label={one.name} line={titles[i].name} value={i < many ? words(gets.get(one.id)!) : 'Not watching'} disabled={i >= many} />{/each}
</Cells>
