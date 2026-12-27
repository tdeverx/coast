<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { label: 'PIN' }, with: { sent: { many: 6, size: 'control' }, asks: { button: { label: 'Continue', icon: 'key' } } } };
</script>
<script lang="ts">
  import { Pin } from '../../index';
  import { unlock } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const button = $derived(options.button && { ...options.button, onclick: () => change('asks', true) });
</script>

<Pin {...options} {button} onfull={async (digits) => { await unlock('', digits); if (options.button) change('asks', false); }} />
