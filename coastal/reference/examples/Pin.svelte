<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = {
    base: { label: 'PIN', asks: true }, with: { sent: { many: 6, size: 'control' } },
    more: [{ title: 'In place of a button', all: { 'Has a PIN': { button: true }, 'Has none': { button: true, asks: false } } }],
  };
</script>
<script lang="ts">
  import { Button, Pin } from '../../index';
  import { unlock } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
</script>

{#snippet button(connected: boolean, from: HTMLElement | undefined)}<Button tinted icon="arrow" label="Continue" {connected} {from} onclick={() => change('asks', true)} />{/snippet}
<Pin {...options} button={options.button || !options.asks ? button : undefined} onfull={(digits) => unlock('', digits)} />
