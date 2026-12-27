<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { label: 'How far it is', at: 2.6 }, range: { at: [0, 4, 0.1] }, more: [{ title: 'at', all: { Asked: { at: 0.5 }, 'On its way': { at: 2.4 }, 'All of it': { at: 3.99 } } }] };
</script>
<script lang="ts">
  import { Steps, type Step } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const steps: Step[] = [
    { name: 'You asked', line: 'Today at 14:02', icon: 'send' }, { name: 'Morgan said yes', line: 'Today at 14:20', icon: 'check' },
    { name: 'On its way', line: 'About 20 minutes', icon: 'download' }, { name: 'Ready to watch', icon: 'play' },
  ];
</script>

<Steps {...options} label={options.label as string} at={options.at as number} {steps} />
