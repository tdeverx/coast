<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { wide: true, with: { across: { few: true }, spread: { across: true, few: true }, end: { few: true } } };
</script>
<script lang="ts">
  import { Stack, Surface, Text } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const { few, ...rest } = $derived(options);
</script>

<Stack {...rest}>{#each ['One', 'Two', 'Three'] as name (name)}<Surface fit={few && options.across !== 'columns' && !!(options.across || options.end)}><Text>{name}</Text></Surface>{/each}</Stack>
