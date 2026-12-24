<!-- The first rows of the hub: party, requests, Backstage. The buttons on the page make things happen, to see the rows come and go. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Bar, Button, Edge, Frame, Hero, Icon, Page, Stack, Surface, Text } from '../../coastal';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import { from } from '../for-you/media';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';

  const hub = new Hub(), going = hub.going;
  untrack(() => { hub.open = true; });
  $effect(() => () => hub.stop());
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && hub.open) hub.out(); }} />

{#snippet lead()}<Hero art={from(5)[0].wide}><Stack>
  <Text as="h1" role="title">Make something happen</Text>
  <Stack across><Button label="Get an invite" onclick={going.invite} /><Button label="Someone joins you" onclick={going.company} /></Stack>
  <Stack across><Button label="Get a request" onclick={going.ask} /><Button label="Server trouble" pressed={going.down} onclick={() => { going.down = !going.down; }} /></Stack>
</Stack></Hero>{/snippet}
{#snippet content()}<Page hero={lead}>{#snippet children()}{/snippet}</Page>{/snippet}

{#snippet bar()}
  <Bar leave={hub.rest} shown={!hub.over}>{#snippet start()}<Surface material="glass" shape="round"><Icon name="search" /><Text quiet>Search</Text></Surface>{/snippet}</Bar>
{/snippet}

{#snippet blur()}<Edge at="right" shade shown={hub.open} />{/snippet}
{#snippet side()}<HubSide {hub} />{/snippet}
{#snippet pill()}<HubPill {hub} />{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} />
<FrameRate />
