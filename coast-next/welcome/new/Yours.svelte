<!-- Concept piece, not in the kit: ways in, two beside each other, each with how many are in it on the picture of the newest. -->
<script lang="ts">
  import { Stack, Surface, Text } from '../../../coastal';
  let { title, ways }: { title: string; ways: { name: string; count: number; art?: string; onclick: () => void }[] } = $props();
</script>

<Stack gap="nest">
  <div data-beside data-ends="all"><Text as="h3">{title}</Text></div>
  <div class="ways">{#each ways as { name, count, art, onclick } (name)}<Surface material="glass" size="row" {art} {onclick}><span class="way"><Text lines={1}>{name}</Text><Text role="small" quiet counts>{count}</Text></span></Surface>{/each}</div>
</Stack>

<style>
  .ways { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-gap); }
  .way { display: grid; text-align: start; }
</style>
