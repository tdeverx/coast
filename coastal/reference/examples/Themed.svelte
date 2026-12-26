<script lang="ts">
  import { Button, Stack, Themed } from '../../index';
  import { themes } from '../themes';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

<Stack across>{#each themes as { id, name, theme } (id)}<Themed {theme} {...options}><Button label={name} onclick={() => {}} /></Themed>{/each}</Stack>
