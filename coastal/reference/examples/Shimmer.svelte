<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: { on: true }, more: [{ title: 'colour', all: { Ink: {}, Blue: { colour: 'var(--info)' }, Amber: { colour: 'var(--warning)' } } }] };
</script>
<script lang="ts">
  import { Icon, Shimmer, Stack, Text } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Shimmer {...options}><Stack across gap="nest"><Icon name="sparkle" /><Text role="title">Getting it ready</Text></Stack></Shimmer>
