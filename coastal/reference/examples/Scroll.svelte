<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, base: { label: 'Example' } };
</script>
<script lang="ts">
  import { Scroll, Stack, Surface, Text } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Surface material="glass" size="panel" nest="tight"><Scroll {...options}><Stack gap="tight">{#each { length: 14 }, i (i)}<Surface><Text>{i + 1}</Text></Surface>{/each}</Stack></Scroll></Surface>
