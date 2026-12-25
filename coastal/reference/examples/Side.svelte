<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { open: true, label: 'Example' }, more: [{ title: 'half', all: { 'With a left half': { halves: true }, 'And the blur under it': { halves: true, further: true } } }] };
</script>
<script lang="ts">
  import { Button, Dock, Edge, Frame, Side, Stack, type SidePage } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import Lines from '../parts/Lines.svelte';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  let deeper = $state(false);
  const page: SidePage = { id: 'more', title: 'One deeper', content: inside };
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet half()}<Stack><Lines /><Lines /></Stack>{/snippet}
{#snippet inside()}<Lines />{/snippet}
{#snippet blur()}<Edge at="right" shade shown={options.open} further={options.halves && options.further && options.halved !== false} />{/snippet}
{#snippet foot()}<Button icon="right" label="Deeper" onclick={() => (deeper = true)} />{/snippet}
{#snippet hub()}<Side {...options} half={options.halves ? half : undefined} onclose={() => change('open', false)} {foot} footed={!deeper} deeper={deeper ? page : undefined} back={deeper ? () => (deeper = false) : undefined}><Stack><Lines /><Lines /></Stack></Side>{/snippet}
{#snippet pill()}<Dock at="top">{#snippet end()}<Button icon="layers" label="Side" pressed={options.open} onclick={() => change('open', !options.open)} />{/snippet}</Dock>{/snippet}
<Frame {content} {blur} {hub} {pill} />
