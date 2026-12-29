<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { open: true, title: 'Card', full: true } };
</script>
<script lang="ts">
  import { Card, Cell, Cells, Edge, Frame, Picker, Side, Switch, Text } from '../../index';
  import { Background, startGround, Studio, type Beside } from '../../studio';
  import { saltglass } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  let beside = $state.raw<Beside>(), shape = $state<'poster' | 'wide'>('poster'), caption = $state(true), ground = $state.raw(startGround);
</script>

{#snippet set()}<Cells title="Look"><Picker icon="crop" label="Shape" bind:value={() => shape, (to) => (shape = to as typeof shape)} options={[{ value: 'poster', label: 'Poster' }, { value: 'wide', label: 'Wide' }]} /><Cell icon="subtitles" label="Name under it"><Switch bind:on={caption} /></Cell><Background bind:ground /></Cells>{/snippet}
{#snippet docs()}<Text long as="p" role="read">What there is to read about a card.</Text>{/snippet}
{#snippet content()}<Studio id="card" art={saltglass.wide} {ground} {...options} options={set} {docs} onbeside={(one) => (beside = one)}><Card {shape} {caption} name={saltglass.name} art={shape === 'wide' ? saltglass.wide : saltglass.tall} /></Studio>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={options.open} />{/snippet}
{#snippet hub()}<Side label="Example" open={options.open} page={beside} preview={beside?.preview}><Cells label="Nothing"><Cell label="Nothing to set" /></Cells></Side>{/snippet}
<Frame {content} {blur} {hub} />
