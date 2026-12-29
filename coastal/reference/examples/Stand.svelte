<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true };
</script>
<script lang="ts">
  import { Cell, Cells, Edge, Frame, Side, Sky } from '../../index';
  import { Background, Stand, startGround, Studio, type Beside, type Ground } from '../../studio';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const start: Ground = { ...startGround, on: 'pattern' };
  let beside = $state.raw<Beside>(), ground = $state.raw(start);
</script>

{#snippet set()}<Cells title="Look"><Background bind:ground {start} /></Cells>{/snippet}
{#snippet content()}<Studio id="stand" title="Example" full fill {ground} open={!!options.aside} options={set} onbeside={(one) => (beside = one)}>{#snippet children(small)}<Stand {...options} {small} dots={ground.on === 'dots'}><Sky weather="clear" /></Stand>{/snippet}</Studio>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={!!options.aside} />{/snippet}
{#snippet hub()}<Side label="Example" open={!!options.aside} page={beside} preview={beside?.preview}><Cells label="Nothing"><Cell label="Nothing to set" /></Cells></Side>{/snippet}
<Frame {content} {blur} {hub} />
