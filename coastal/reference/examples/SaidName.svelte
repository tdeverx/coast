<script module lang="ts">
  import type { About as Shows } from '../examples';
  export const about: Shows = { base: { text: 'Low Tide', href: '#SaidName' } };
</script>
<script lang="ts">
  import { SaidName, Text } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Text as="p"><Text inline quiet>A match because you like </Text><SaidName text="" {...options} /><Text inline quiet>.</Text></Text>
