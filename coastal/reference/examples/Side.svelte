<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { open: true, label: 'Example' } };
</script>
<script lang="ts">
  import { Bar, Button, Edge, Frame, Side, Stack, type SidePage } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import Lines from '../parts/Lines.svelte';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  let deeper = $state(false);
  const page: SidePage = { id: 'more', title: 'One deeper', content: inside };
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet inside()}<Lines />{/snippet}
{#snippet blur()}<Edge at="right" shade shown={options.open} />{/snippet}
{#snippet foot()}<Button icon={deeper ? 'left' : 'right'} label={deeper ? 'Back' : 'Deeper'} onclick={() => (deeper = !deeper)} />{/snippet}
{#snippet hub()}<Side {...options} onclose={() => change('open', false)} {foot} page={deeper ? page : undefined}><Stack><Lines /><Lines /></Stack></Side>{/snippet}
{#snippet pill()}<Bar>{#snippet end()}<Button icon="layers" label="Side" pressed={options.open} onclick={() => change('open', !options.open)} />{/snippet}</Bar>{/snippet}
<Frame {content} {blur} {hub} {pill} />
