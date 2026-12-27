<!-- What sharing the bandwidth would give as it is set now, worked out on an example, for as many people as you like. -->
<script lang="ts">
  import { Cell, Cells, Slider } from 'coastal';
  import { share } from '#lib/automations/share.js';
  import type { Step } from '#lib/automations/steps.js';
  import { levelWord } from './words';
  let { step }: { step: Step } = $props();
  const example = [{ id: '1', wants: 90, standing: 'good' }, { id: '2', wants: 18, standing: 'reduced' }, { id: '3', wants: 60, standing: 'good' }, { id: '4', wants: 8, standing: 'good' }, { id: '5', wants: 40, standing: 'low' }] as const;
  let many = $state(3);
  const by = $derived(step.set.split === 'by-standing');
  const gets = $derived(share(example.slice(0, many), { cap: +step.set.cap!, most: +step.set.most!, least: +step.set.least!, split: `${step.set.split}`, full: `${step.set.full}` }));
  const words = (mbps: number) => (mbps ? `${mbps < 10 ? Math.round(mbps * 10) / 10 : Math.round(mbps)} Mbps` : 'Waits');
</script>

<Cells title="Try it" message="An example, not who is watching now.">
  <Cell icon="friends" label="Watching" value={`${many}`}><Slider min={1} max={example.length} marks says={(value) => `${value} watching`} bind:value={many} /></Cell>
  {#each example as one, i (one.id)}<Cell icon="film" label={`A movie of ${one.wants} Mbps`} line={by ? `Standing ${levelWord(one.standing).toLowerCase()}` : undefined} value={i < many ? words(gets.get(one.id)!) : 'Not watching'} disabled={i >= many} />{/each}
</Cells>
