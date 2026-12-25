<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { base: {} };
</script>
<script lang="ts">
  import { Dot, Stack, Text } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Stack across gap="nest"><Dot {...options} /><Text>Online</Text></Stack>
