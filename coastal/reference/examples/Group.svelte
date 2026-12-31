<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { gap: 'gap' }, with: { down: { wide: true }, at: { tall: true }, end: { down: true } }, more: [{ title: 'connected', all: { 'Pulled away': { connected: false }, 'One with it': { connected: true } } }] };
</script>
<script lang="ts">
  import { Button, Group, Surface, Text } from '../../index';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const { connected, wide, tall, ...rest } = $derived(options);
  const flip = () => change('connected', !connected);
</script>

<Group {...rest}>
  <Button material={options.material ?? 'glass'} bare={!wide} {wide} icon="settings" label="Settings" {connected} onclick={flip} />
  <Surface material={options.material ?? 'glass'} shape={tall ? 'corner' : 'round'} size={tall ? 'row' : 'control'} fit={!wide} onclick={flip}><Text>Your hub</Text></Surface>
</Group>
