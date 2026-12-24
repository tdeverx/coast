<!-- The hub's first page: what waits for you, then friends, then the latest. All the same cell. -->
<script lang="ts">
  import { flip } from 'svelte/animate'; import PartyCell from '../demo/hub/PartyCell.svelte'; import MusicCell from '../demo/hub/MusicCell.svelte'; import Group from '../sidebar/parts/Group.svelte'; import PersonRow from '../sidebar/parts/PersonRow.svelte'; import MiniWeek from '../sidebar/parts/MiniWeek.svelte'; import Button from '../../components/Button.svelte'; import NoteCell from './NoteCell.svelte'; import { useMoves } from '../../system/feel'; import { useTalk } from './talk.svelte';
  const talk = useTalk(), moves = useMoves(); let kept = $state<string[]>([]);
  // One you just answered stays where it was, saying so, until it has had its moment.
  const waits = $derived(talk.notes.filter(n => n.open || n.fresh || kept.includes(n.id))), rest = $derived(talk.notes.filter(n => !waits.includes(n)).slice(0, 3));
  $effect(() => { for (const n of talk.notes) if (n.open && !kept.includes(n.id)) kept = [...kept, n.id]; else if (!n.open && kept.includes(n.id)) { const id = n.id, t = setTimeout(() => { const now = talk.notes.find(x => x.id === id); if (!now?.open) kept = kept.filter(x => x !== id); }, 4000); return () => clearTimeout(t); } });
</script>
{#snippet all()}<Button actionSize="badge" contentSpec={{ text: 'See all' }} onclick={e => talk.side.go({ kind: 'activity' }, e)} />{/snippet}
{#if talk.joined || talk.music || waits.length}<div class="stack">{#if talk.joined}<div in:moves.pop out:moves.fold><PartyCell /></div>{/if}{#if talk.music}<div in:moves.pop out:moves.fold><MusicCell /></div>{/if}
  {#each waits as n (n.id)}<div animate:flip={moves.flip} in:moves.pop out:moves.fold><NoteCell note={n} />{#if n.undo}<span class="undo" in:moves.pop><Button actionSize="small" contentSpec={{ text: 'Undo' }} onclick={() => n.back()} /></span>{/if}</div>{/each}</div>{/if}
<Group title="Friends" count={talk.online.length} i={1}><div class="stack">{#each talk.friends.slice(0, 5) as person (person.id)}<PersonRow {person} ring={false} />{/each}</div></Group>
<Group title="Activity" end={all} i={2}><div class="stack">{#each rest as n (n.id)}<div animate:flip={moves.flip} in:moves.pop out:moves.fold><NoteCell note={n} time /></div>{/each}</div></Group>
<Group title="Your week" i={3}><MiniWeek /></Group>
<style>.stack { display: grid; gap: var(--hub-gap); } .stack > div { position: relative; } .undo { position: absolute; right: 10px; top: 50%; translate: 0 -50%; }</style>
