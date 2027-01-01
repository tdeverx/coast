<!-- Someone's own mix in the sidebar: what comes next, how it goes, and what is in it. -->
<script lang="ts">
  import { Button, Card, Cell, Cells, Empty, Picker, Section, Stack, Switch, Waiting } from 'coastal';
  import type { MixTitle } from '#lib/mix/model.js';
  import type { Often } from '#lib/mix/order.js';
  import Trouble from '../Trouble.svelte';
  import type { Hub } from '../hub/hub.svelte';
  import { shownOf } from '../titles';
  import { time } from '../when';
  import { own } from './own.svelte';
  let { hub }: { hub: Hub } = $props();
  $effect(() => { void own.read(); });
  /** by hand: a few hours of it */
  const MANY = 6;
  const often = [{ value: 'never', label: 'Never' }, { value: 'sometimes', label: 'Now and then' }, { value: 'often', label: 'Often' }];
  const line = ({ title, waits }: MixTitle) => (title.kind === 'movie' ? 'Movie' : waits ? `Season ${waits} later` : 'Show');
  const open = () => hub.mix('add');
</script>

{#snippet shuffle()}<Button bare icon="shuffle" label="Shuffle what comes next" onclick={() => void own.shuffle()} />{/snippet}
{#snippet add()}<Button bare icon="plus" label="Add to your mix" onclick={open} />{/snippet}

{#if own.all}
  {#if own.titles.length}
    {#if own.list.length}<Section title="Up next" end={shuffle}>{#each own.times.slice(0, MANY) as { on, from }, i (on.key)}{@const title = shownOf(on.item, true)}<Card shape="wide" caption name={title.name} art={on.item.kind === 'episode' ? title.thumbs : title.wides} line={i ? time(from) : own.on ? 'On now' : 'Where you left off'} onclick={i ? undefined : () => void own.tune()} />{/each}</Section>
    {:else}<Stack><Empty caption icon="antenna" title="Nothing can play now" line="What is in your mix isn’t in your library." /></Stack>{/if}
    <Stack><Cells title="How it goes" message={own.all.tells ? 'Anywhere else, this can move what you are watching back to an old episode. In Coast it never does.' : 'Counts as watched in Coast. Your progress stays where it is.'} state={own.all.tells ? 'wrong' : undefined}>
      <Picker icon="film" label="Movies in between" options={often} bind:value={() => own.all!.often, (to) => void own.often(to as Often)} />
      <Cell icon="link" label="Tell Trakt and Jellyfin too"><Switch label="Tell Trakt and Jellyfin too" bind:on={() => own.all!.tells, (on) => void own.tell(on)} /></Cell>
    </Cells></Stack>
    <Section title="In your mix" list="cards" end={add}>{#each own.titles as one (one.title.id)}{@const title = shownOf(one.title)}<Card caption name={title.name} art={title.talls} line={line(one)}>{#snippet menu()}{#if one.waits}<Cell icon="clock" label={`Season ${one.waits} joins once you finish it`} disabled onclick={() => {}} />{/if}<Cell icon="close" label="Take out of your mix" onclick={() => void own.remove(one.title.id)} />{/snippet}</Card>{/each}</Section>
  {:else}<Stack><Empty icon="antenna" title="A channel of your own" line="Add movies and shows you have seen. They play one after the other, shuffled." /><Button tinted icon="plus" label="Add what you have seen" onclick={open} /></Stack>{/if}
{:else if own.failed}<Trouble what="Your mix" onretry={() => void own.read()} />
{:else}<Waiting as="tiles" />{/if}
