<script module lang="ts">
  import type { About } from '../examples';
  export const about: About = { screen: true, base: { at: 'center' }, more: [{ title: 'Tracker the top', all: { 'Two ends': { at: 'top', ends: true } } }] };
</script>
<script lang="ts">
  import { Button, Dock, Frame, Surface, Stack, Text } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import type { Shown } from '../examples';
  let { options }: Shown = $props();
  const { ends, ...rest } = $derived(options);
  const none = () => {};
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet dialog()}<Dock {...rest}><Surface material="glass" size="panel"><Stack><Text role="title">Leave the party?</Text><Button wide label="Leave" danger onclick={none} /></Stack></Surface></Dock>{/snippet}
{#snippet bar()}<Dock {...rest}>{#snippet start()}<Button icon="search" label="Search" onclick={none} />{/snippet}{#snippet end()}<Button bare icon="settings" label="Settings" onclick={none} />{/snippet}</Dock>{/snippet}
<Frame {content} dialog={ends ? undefined : dialog} bar={ends ? bar : undefined} />
