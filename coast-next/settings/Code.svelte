<!-- The six digits out of an email or an app, as one line. It says when a right one is there. -->
<script lang="ts">
  import { Cell, Field } from '../../coastal';
  import { checks } from './security.svelte';
  let { label = 'Code', message, onright }: { label?: string; message?: string; onright: () => void } = $props();
  // by hand: these codes have six digits everywhere
  const long = 6;
  let digits = $state(''), how = $state<'busy' | 'wrong'>();
  async function type(text: string) {
    if (how === 'busy') return;
    how = undefined;
    if (!/^\d+$/.test(text) || text.length < long) return;
    how = 'busy';
    const right = await checks(text);
    how = right ? undefined : 'wrong';
    if (right) onright();
  }
</script>

<Cell icon="key" {label}><Field kind="tel" length={long} pattern={`[0-9]{${long}}`} autocomplete="one-time-code" placeholder="6 digits" first state={how ?? (message ? 'info' : undefined)} message={how === 'wrong' ? 'Not the right code' : message} bind:value={digits} onchange={(text) => void type(text)} /></Cell>
