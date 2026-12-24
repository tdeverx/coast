<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true };
</script>
<script lang="ts">
  import { Bar, Button, Frame } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const none = () => {};
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet bar()}<Bar {...options}>{#snippet start()}<Button icon="search" label="Search" onclick={none} />{/snippet}{#snippet end()}<Button bare icon="settings" label="Settings" onclick={none} />{/snippet}</Bar>{/snippet}
<Frame {content} {bar} />
