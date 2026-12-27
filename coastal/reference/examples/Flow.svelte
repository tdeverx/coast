<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { label: 'What happens to a request' } };
</script>
<script lang="ts">
  import { Cell, Cells, Flow, passed, type FlowStep } from '../../index';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  type Step = FlowStep & { name: string; icon: 'ticket' | 'checklist' | 'check' | 'clock' };
  const steps: Step[] = [{ id: 'start', name: 'A request comes in', icon: 'ticket' }, { id: 'room', name: 'Is there room?', icon: 'checklist', ways: [
    { id: 'yes', label: 'Yes', steps: [{ id: 'send', name: 'Send it on', icon: 'check' }] as Step[] }, { id: 'no', label: 'Otherwise', steps: [{ id: 'wait', name: 'Wait a day', icon: 'clock' }] as Step[] }] }];
</script>

<Flow {...options} {steps} lit={passed(steps, ['room/no'])}>{#snippet children(step: Step)}<Cells><Cell icon={step.icon} label={step.name} opens open={options.at === step.id} onclick={() => change('at', options.at === step.id ? undefined : step.id)} /></Cells>{/snippet}</Flow>
