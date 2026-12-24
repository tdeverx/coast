<!-- The first rows of the hub: party, requests, Backstage. The buttons on the page make things happen, to see the rows come and go. -->
<script lang="ts">
  import { Bar, Button, Cell, Cells, Edge, Frame, Hero, Icon, Page, Pill, Rows, Side, Stack, Surface, Swap, Switcher, Text } from '../../coastal';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import { from } from '../for-you/media';
  import { people, statuses, unlock } from '../hub/people';
  import { Going } from './going.svelte';

  const going = new Going();
  let hub = $state(true), who = $state(false), me = $state('morgan'), status = $state('online');
  let rest = $state(0), room = $state(0), over = $state(false);
  const notes = $derived(going.notes(me, () => { me = 'backstage'; }));
  const flip = () => { hub = !hub; if (!hub) who = false; };
  const none = () => {};
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && hub) flip(); }} />

{#snippet lead()}<Hero art={from(5)[0].wide}><Stack>
  <Text as="h1" role="title">Make something happen</Text>
  <Stack across gap="nest"><Button label="Get an invite" onclick={going.invite} /><Button label="Someone joins you" onclick={going.company} /></Stack>
  <Stack across gap="nest"><Button label="Get a request" onclick={going.ask} /><Button label="Server trouble" pressed={going.down} onclick={() => { going.down = !going.down; }} /></Stack>
</Stack></Hero>{/snippet}
{#snippet content()}<Page hero={lead}>{#snippet children()}{/snippet}</Page>{/snippet}

{#snippet bar()}
  <Bar leave={rest} shown={!over}>{#snippet start()}<Surface material="glass" shape="round"><Icon name="search" /><Text quiet>Search</Text></Surface>{/snippet}</Bar>
{/snippet}

{#snippet blur()}<Edge at="right" shade shown={hub} />{/snippet}

{#snippet side()}
  <Side label="Your hub" open={hub} covered={who}>
    {#snippet header()}
      <Switcher {people} bind:value={me} bind:open={who} {unlock} bind:status statuses={me === 'backstage' ? undefined : statuses} leave={room}>
        <Cells>
          <Cell icon="friends" label="Manage profiles" opens onclick={none} />
          <Cell icon="logout" label="Log out" onclick={none} />
        </Cells>
      </Switcher>
    {/snippet}
    <Rows label="What’s going on" {notes} />
  </Side>
{/snippet}

{#snippet pill()}
  <Pill label="Your hub" pressed={hub} onclick={flip} bind:width={rest} bind:reach={room} bind:over>
    {#snippet beside()}
      <Button bare icon="bell" label="Activity" connected={!hub} onclick={none} />
      <Button bare icon="settings" label="Settings" connected={!hub} onclick={none} />
    {/snippet}
    <Surface shape="circle" /><Swap fit what={hub ? 'close' : 'left'}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap>
  </Pill>
{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} />
<FrameRate />
