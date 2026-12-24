<!-- Activity in the hub: what happened, on one line down to now. -->
<script lang="ts">
  import { Bar, Button, Edge, Frame, Hero, Icon, Media, Page, Pill, Section, Side, Stack, Surface, Swap, Text, Timeline, since } from '../../coastal';
  import FrameRate from '../../coastal/tools/FrameRate.svelte';
  import { from } from '../for-you/media';
  import { History } from './history.svelte';

  const history = new History(), titles = from(0);
  let hub = $state(true), looked = $state(history.now - 60 * 60_000), rest = $state(0), over = $state(false);
  let feed: Timeline | undefined = $state(), ahead: number | undefined = $state();
  const unseen = $derived(since(history.moments, looked) + history.waiting);
  $effect(() => () => history.stop());
  const coming = ['party', 'loved', 'plan', 'ready', 'trakt', 'race'];
  let next = 0;
  const happen = () => history.say(coming[next++ % coming.length]);
</script>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape') hub = false; }} />

{#snippet lead()}<Hero art={titles[0].wide}><Stack gap="nest"><Text as="h1" role="hero">{titles[0].name}</Text></Stack></Hero>{/snippet}
{#snippet content()}
  <Page hero={lead}>
    <Section title="Carry on">{#each titles.slice(4) as title (title.id)}<Media shape="wide" art={title.wide} name={title.name} />{/each}</Section>
    <Section title="New to you">{#each titles.slice(1) as title (title.id)}<Media art={title.tall} name={title.name} />{/each}</Section>
  </Page>
{/snippet}
{#snippet bar()}<Bar leave={rest} shown={!over}>{#snippet start()}<Button icon="sparkle" label="Something happens" onclick={happen} />{/snippet}</Bar>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={hub} />{/snippet}
{#snippet side()}
  <Side label="Activity" open={hub} footed={ahead !== undefined}>
    {#snippet foot()}<Button icon="down" label={ahead ? `${ahead} new` : 'Now'} onclick={() => feed?.forward()} />{/snippet}
    <Timeline bind:this={feed} label="Activity" moments={history.moments} now={history.now} bind:looked bind:ahead shown={hub} />
  </Side>
{/snippet}
{#snippet pill()}
  <Pill notes={history.notes} onleave={history.leave} label="Your hub" pressed={hub} onclick={() => (hub = !hub)} bind:width={rest} bind:over>
    <Surface shape="circle" />{#if unseen && !hub}<Text counts>{unseen}</Text>{/if}<Swap fit what={hub ? 'close' : 'left'}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap>
  </Pill>
{/snippet}

<Frame {content} {bar} {blur} hub={side} {pill} />
<FrameRate />
