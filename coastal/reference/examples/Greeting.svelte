<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { hello: 'Evening', name: 'Morgan', line: 'You were away a day.', label: 'While you were away' } };
</script>
<script lang="ts">
  import { Button, Edge, Frame, Greeting, Side } from '../../index';
  import { told } from '../made-up';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

{#snippet blur()}<Edge at="right" shade />{/snippet}
{#snippet foot()}<Button label="Skip" />{/snippet}
{#snippet hub()}<Side open label="Your hub" {foot}><Greeting {...{ hello: '', name: '', line: '', label: '', ...options }} all={told} /></Side>{/snippet}
<Frame {blur} {hub} />
