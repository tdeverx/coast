<!-- The first rows of the hub: party, requests, Backstage. The buttons on the page make things happen, to see the rows come and go. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, Dock, Edge, Frame, Hero, Icon, Page, Stack, Surface, Text } from '../../coastal';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import { from } from '../for-you/media';
  import { Hub } from '../hub/sidebar.svelte';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';

  const hub = new Hub(), { going, running } = hub;
  untrack(() => { hub.open = true; });
  $effect(() => () => hub.stop());
</script>

{#snippet lead()}<Hero titles={[{ id: 'Make something happen', name: 'Make something happen', art: from(5)[0].wide }]}>{#snippet actions()}
    <Button label="Get an invite" onclick={going.asked} />
    <Button label="Someone joins you" onclick={going.company} />
    <Button label="Get a request" onclick={going.ask} />
    <Button label="Server trouble" pressed={running.down} onclick={() => { running.down = !running.down; }} />
  {/snippet}</Hero>{/snippet}
{#snippet content()}<Page hero={lead}>{#snippet children()}{/snippet}</Page>{/snippet}

{#snippet bar()}
  <Dock at="top" leave={hub.rest} shown={!hub.over}>{#snippet start()}<Surface material="glass" shape="round"><Icon name="search" /><Text quiet>Search</Text></Surface>{/snippet}</Dock>
{/snippet}

{#snippet blur()}<Edge at="right" shade shown={hub.open} />{/snippet}
{#snippet side()}<HubSide {hub} />{/snippet}
{#snippet pill()}<HubPill {hub} />{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} />
<FrameRate />
