<!-- The top of the hub: who you are, switching, and the buttons that break off from the pill. The rows are blank on purpose. -->
<script lang="ts">
  import { Bar, Edge, Frame, Hero, Icon, Media, Morph, Page, Section, Side, Stack, Surface, Switcher, Text } from '../../coastal';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import { from } from '../for-you/media';
  import { people, start, statuses, unlock } from './people';

  let hub = $state(true), who = $state(false), me = $state('morgan'), status = $state('online');
  // The pill alone, for the search. The pill and what broke off from it, for the header.
  let alone = $state(0), together = $state(0);
  const titles = $derived(from(start[me]));
  const flip = () => { hub = !hub; if (!hub) who = false; };
  const none = () => {};
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape' && hub) flip(); }} />

{#snippet lead()}<Hero art={titles[0].wide}><Stack gap="nest"><Text as="h1" role="hero">{titles[0].name}</Text></Stack></Hero>{/snippet}
{#snippet content()}
  <Page hero={lead}>
    <Section title="Carry on">{#each titles.slice(4) as title (title.id)}<Media shape="wide" art={title.wide} name={title.name} />{/each}</Section>
    <Section title="New to you">{#each titles.slice(1) as title (title.id)}<Media art={title.tall} name={title.name} />{/each}</Section>
  </Page>
{/snippet}

{#snippet bar()}
  <Bar leave={alone}>{#snippet start()}<Surface material="glass" shape="round"><Icon name="search" /><Text quiet>Search</Text></Surface>{/snippet}</Bar>
{/snippet}

{#snippet blur()}<Edge at="right" shade shown={hub} />{/snippet}

{#snippet side()}
  <Side label="Your hub" open={hub} covered={who}>
    {#snippet header()}
      <Switcher {people} bind:value={me} bind:open={who} {unlock} bind:status statuses={me === 'backstage' ? undefined : statuses} leave={together}>
        <Stack gap="nest">
          <Surface size="row" onclick={none}><Icon name="people" /><Text>Manage profiles</Text></Surface>
          <Surface size="row" onclick={none}><Icon name="leave" /><Text>Log out</Text></Surface>
        </Stack>
      </Switcher>
    {/snippet}
    <Stack gap="nest">{#each { length: 14 }, row (row)}<Surface size="row" />{/each}</Stack>
  </Side>
{/snippet}

{#snippet pill()}
  {#snippet main()}<Surface material="glass" shape="round" nest label="Your hub" pressed={hub} onclick={flip}><Surface shape="circle" /><Icon name={hub ? 'close' : 'left'} /></Surface>{/snippet}
  {#snippet settings()}<Surface material="glass" shape="circle" label="Settings" onclick={none}><Icon name="settings" /></Surface>{/snippet}
  {#snippet activity()}<Surface material="glass" shape="circle" label="Activity" onclick={none}><Icon name="bell" /></Surface>{/snippet}
  <Bar bind:width={together}>{#snippet end()}<Morph open={hub} left bind:width={alone} pieces={[main, settings, activity]} />{/snippet}</Bar>
{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} />
<FrameRate />
