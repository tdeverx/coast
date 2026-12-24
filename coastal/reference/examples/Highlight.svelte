<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = {};
</script>
<script lang="ts">
  import { Highlight, Surface, Text } from '../../index';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Surface material="glass" shape="round" nest fit><Highlight {...options} />{#each ['One', 'Two', 'Three'] as name (name)}<Surface shape="round" fit onclick={() => {}}><Text>{name}</Text></Surface>{/each}</Surface>
