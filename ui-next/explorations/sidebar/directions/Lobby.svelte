<!-- People first. The same people, seen one by one or gathered round what they share. -->
<script lang="ts">
  import { flip } from 'svelte/animate';
  import Shell from '../parts/Shell.svelte'; import Me from '../parts/Me.svelte'; import Asks from '../parts/Asks.svelte'; import Group from '../parts/Group.svelte'; import PersonRow from '../parts/PersonRow.svelte'; import WithNav from '../parts/WithNav.svelte'; import Plate from '../../shared/Plate.svelte'; import Face from '../../../system/Face.svelte'; import Bar from '../../../system/Bar.svelte'; import Button from '../../../components/Button.svelte'; import SegmentedControl from '../../../components/SegmentedControl.svelte'; import Icon from '../../../components/internal/Icon.svelte';
  import { useHub } from '../system/hub.svelte'; import { useMoves } from '../../../system/feel'; import { titles, kindIcon, people, party, type Person } from '../../shared/data';
  const hub = useHub(), moves = useMoves(); let view = $state('rooms');
  const rooms = $derived.by(() => { const map = new Map<string, Person[]>(); for (const f of hub.online) if (f.title) map.set(f.title, [...(map.get(f.title) ?? []), f]); if (hub.joined) map.set(party.title, [...(map.get(party.title) ?? []), people[hub.profile]]); return [...map].sort((a, b) => b[1].length - a[1].length); });
  const away = $derived(hub.friends.filter(f => f.status === 'offline'));
</script>
<Shell label="Friends"><WithNav>{#snippet children(nav)}
  <Me />
  {#if hub.asks.length || hub.answered}<Asks max={2} />{/if}
  <Group title="Around now" count={hub.online.length} i={1}>
    {#snippet end()}<SegmentedControl label="Show friends as" bind:value={view} options={[{ value: 'rooms', label: 'Rooms' }, { value: 'list', label: 'List' }]} />{/snippet}
    {#if view === 'rooms'}<div class="rooms">{#each rooms as [id, list], i (id)}{@const t = titles[id]}
      <div class="room" class:big={list.length > 1} animate:flip={moves.flip} in:moves.arrive|global={{ i: i + 2 }}>
        <Plate art={id} shape={list.length > 1 ? 'wide' : 'tall'} fade="none" label={`${list.map(p => p.name).join(' and ')}, ${t.name}`} onclick={e => nav.go(list.length > 1 ? { kind: 'party' } : { kind: 'friend', id: list[0].id }, e)}>
          <div class="in"><div class="crowd">{#each list as p, n (p.id)}<span in:moves.pop style:z-index={9 - n}><Face person={p} size={list.length > 1 ? 56 : 48} dot={p.status !== 'online'} /></span>{/each}{#if list.length > 1 && !hub.joined}<button class="seat" type="button" aria-label="Take a seat" onclick={() => hub.joined = true}><Icon name="plus" /></button>{/if}</div>
            <div class="cap"><span class="two"><strong>{list.length > 1 ? t.name : list[0].name}</strong><span>{list.length > 1 ? (hub.joined ? 'You’re in' : list.map(p => p.name).join(' and ')) : t.name}</span></span>{#if list.length === 1}<Icon name={kindIcon[t.kind]} />{/if}</div>{#if list[0].progress}<Bar value={list[0].progress} />{/if}</div>
        </Plate></div>{/each}</div>
    {:else}{#each hub.online as person, i (person.id)}<div in:moves.arrive={{ i }}><PersonRow {person} /></div>{/each}{/if}
  </Group>
  {#if !hub.online.length}<Plate><div class="empty"><strong>Quiet tonight</strong><Button actionSize="small" contentSpec={{ text: 'Invite someone', icon: 'plus' }} /></div></Plate>{/if}
  <Group title="Earlier" i={4}>{#each away as person (person.id)}<PersonRow {person} />{/each}</Group>
{/snippet}</WithNav></Shell>
<style>
  .rooms { display: grid; grid-template-columns: 1fr 1fr; gap: var(--hub-gap); } .room { height: 176px; } .big { grid-column: 1 / -1; height: 200px; }
  .in { height: 100%; display: flex; flex-direction: column; justify-content: space-between; gap: 10px; padding: 12px; border-radius: var(--glass-surface-radius); background: linear-gradient(rgb(0 0 0 / .12), transparent 40%, rgb(0 0 0 / .68)); }
  .crowd { display: flex; flex: 1; } .crowd > * + * { margin-left: -12px; } .crowd > span { height: fit-content; border-radius: 50%; box-shadow: 0 6px 18px rgb(0 0 0 / .35); }
  .seat { width: 56px; height: 56px; border-radius: 50%; border: 2px dashed rgb(255 255 255 / .75); background: rgb(0 0 0 / .28); display: grid; place-items: center; cursor: pointer; transition: scale var(--move); } .seat:hover { scale: 1.08; } .seat :global(svg) { width: 20px; }
  .cap { display: flex; align-items: flex-end; justify-content: space-between; gap: 8px; text-shadow: 0 1px 8px rgb(0 0 0 / .6); } .cap :global(svg) { width: 16px; height: 16px; flex: none; } .big strong { font: 850 20px/24px var(--font-sans); letter-spacing: -.02em; } .cap .two span { color: rgb(255 255 255 / .85); }
  .empty { display: flex; align-items: center; justify-content: space-between; padding: 14px 14px 14px 16px; font: var(--title); }
</style>
