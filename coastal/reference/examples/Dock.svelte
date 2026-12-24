<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { at: 'center' } };
</script>
<script lang="ts">
  import { Button, Dock, Frame, Surface, Stack, Text } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet dialog()}<Dock {...options}><Surface material="glass" size="panel"><Stack><Text role="title">Leave the party?</Text><Button wide material="fill" label="Leave" danger onclick={() => {}} /></Stack></Surface></Dock>{/snippet}
<Frame {content} {dialog} />
