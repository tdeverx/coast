<!-- The hub's first page, three ways round. The rows are the same in each. -->
<script lang="ts">
  import Head from './Head.svelte'; import PartyCell from './PartyCell.svelte'; import MusicCell from './MusicCell.svelte'; import Waiting from './Waiting.svelte'; import TimeLine from './TimeLine.svelte'; import Goals from './Goals.svelte'; import Yours from './Yours.svelte';
  import Group from '../../sidebar/parts/Group.svelte'; import PersonRow from '../../sidebar/parts/PersonRow.svelte'; import NewsRow from '../../sidebar/parts/NewsRow.svelte'; import MiniWeek from '../../sidebar/parts/MiniWeek.svelte'; import Strip from '../../sidebar/parts/Strip.svelte'; import Card from '../../sidebar/parts/Card.svelte'; import SegmentedControl from '../../../components/SegmentedControl.svelte'; import Button from '../../../components/Button.svelte'; import { useMoves } from '../../../system/feel'; import { useCoast } from '../coast.svelte';
  const coast = useCoast(), moves = useMoves(), home = $derived(coast.take.home);
</script>
{#snippet live()}{#if coast.parts.live}{@render coast.parts.live()}{:else}{#if coast.invite || coast.joined}<div in:moves.pop out:moves.fold><PartyCell /></div>{/if}{#if coast.music}<div in:moves.pop out:moves.fold><MusicCell /></div>{/if}{/if}{@render coast.parts.row?.()}{/snippet}
{#snippet friends()}<div class="stack">{#each coast.friends as person (person.id)}<PersonRow {person} ring={false} />{/each}</div>{/snippet}
{#snippet from()}<Strip><Card id="understory" line="Theo" name /><Card id="paper-astronomers" line="Ana" name /><Card id="amber-route" line="Mira" name /><Card id="glasshouse-nine" line="Wren" name /></Strip>{/snippet}
{#snippet all()}<Button actionSize="badge" contentSpec={{ text: 'See all' }} onclick={e => coast.side.go({ kind: 'activity' }, e)} />{/snippet}
<div class="head" class:stuck={home === 'now'}><Head /></div>
{#if coast.parts.home}{@render coast.parts.home()}
{:else if home === 'rows'}
  <div class="stack live">{@render live()}<Waiting /></div>
  <Group title="Friends" count={coast.online.length} i={1}>{@render friends()}</Group>
  <Group title="Activity" end={all} i={2}><div class="stack">{#each coast.news.slice(0, 2) as item (item.id)}<NewsRow {item} />{/each}<Goals only="near" /></div></Group>
  <Group title="From friends" i={3}>{@render from()}</Group><Group title="Your week" i={4}><MiniWeek /></Group><Group title="Yours" i={5}><Yours /></Group>
{:else if home === 'tabs'}
  <div class="stack live">{@render live()}</div>
  <div class="tabs"><SegmentedControl label="Your hub" value={coast.tab} onchange={v => coast.tab = v as typeof coast.tab} options={[{ value: 'friends', label: 'Friends' }, { value: 'activity', label: 'Activity' }, { value: 'yours', label: 'Yours' }]} /></div>
  {#key coast.tab}<div class="tab" in:moves.arrive={{ y: 16 }}>
    {#if coast.tab === 'friends'}{@render friends()}<Group title="From friends" i={1}>{@render from()}</Group>
    {:else if coast.tab === 'activity'}<Waiting /><TimeLine centred={false} /><Goals />
    {:else}<Yours /><Group title="Your week" i={1}><MiniWeek /></Group><Group title="Added lately" i={2}><Strip><Card id="winterkeep" /><Card id="amber-route" /><Card id="understory" /><Card id="glasshouse-nine" /></Strip></Group>{/if}</div>{/key}
{:else}
  <TimeLine top={96}>{#snippet now()}{@render live()}<Waiting />{@render friends()}{/snippet}</TimeLine>
  <Group title="Your week"><MiniWeek /></Group><Group title="From friends">{@render from()}</Group><Group title="Yours"><Yours /></Group>
{/if}
<style>.stack { display: grid; gap: var(--hub-gap); } .live:empty { display: none; } .tab { display: grid; gap: var(--group-gap); min-width: 0; } .tabs { display: grid; } .stuck { position: sticky; top: 0; z-index: 4; margin: -24px calc(-1 * var(--hub-gutter)) 0; padding: 24px var(--hub-gutter) 16px; } .stuck::before { content: ''; position: absolute; inset: 0 0 -12px; backdrop-filter: blur(16px); background: rgb(0 0 0 / .35); mask-image: linear-gradient(#000 70%, transparent), linear-gradient(to right, transparent, #000 38%); mask-composite: intersect; }</style>
