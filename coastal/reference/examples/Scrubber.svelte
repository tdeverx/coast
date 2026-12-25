<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { label: 'Night Ferry', at: 1710, length: 6840 }, range: { at: [0, 6840, 30] } };
</script>
<script lang="ts">
  import { clock, Scrubber, Stack, Text } from '../../index';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  let moving = $state(undefined as number | undefined);
</script>

<Stack gap="nest"><Scrubber {...options} bind:moving onseek={(at) => change('at', at)} /><Text role="small" quiet counts>{clock(moving ?? options.at)}</Text></Stack>
