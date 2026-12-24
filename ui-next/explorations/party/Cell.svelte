<!-- The party, asked or joined: one cell that never leaves its place under the header. Joining lets its picture out
     to fill the top of the sidebar; leaving brings it back. -->
<script lang="ts">
  import Plate from '../shared/Plate.svelte'; import Button from '../../components/Button.svelte'; import { useMoves } from '../../system/feel'; import { party as film, titles } from '../shared/data'; import { clock, useNav } from '../sidebar/system/hub.svelte'; import { time, useParty } from './party.svelte';
  let { bare }: { /** Its picture is somewhere else right now. */ bare: boolean } = $props();
  const party = useParty(), nav = useNav(), moves = useMoves(), name = titles[film.title].name; const row = $derived(party.way.invite === 'row');
  const press = (e: MouseEvent) => { if (!party.joined) nav.go({ kind: 'party' }, e); else if (party.way.everyone === 'inside') nav.go({ kind: 'title', id: film.title }, e); else party.see(e); };
  const when = $derived(party.joined ? time(party.at) : party.invite?.seconds ? clock(party.invite.seconds) : 'Now');
</script>
<div class="cell" class:slim={row} class:joined={party.joined} class:bare bind:this={party.cell}><Plate art={film.title} fade={row ? 'end' : 'none'} radius="24px" label={party.joined ? `${name}, ${party.with}` : `${name}, ${party.invite?.text}`} onclick={press}><div class="in">
  {#if !row}<span class="at nums">{when}</span>{/if}
  <div class="foot"><span class="two"><strong>{name}</strong><span>{#if row}<b class="nums">{when}</b>{/if} {party.joined ? party.with : party.invite?.text}</span></span>
    {#key party.joined}<span in:moves.pop><Button actionSize="regular" contentSpec={{ text: party.joined ? 'Leave' : 'Join', icon: party.joined ? 'logout' : 'party' }} onclick={() => party.joined ? party.leave() : party.joined = true} /></span>{/key}</div>
</div></Plate></div>
<style>
  .cell { height: 160px; transition: height var(--move); } .cell.slim { height: 72px; } .cell :global(.under img) { transition: scale var(--move); } .joined :global(.glass) { backdrop-filter: none !important; } .bare :global(.under img) { opacity: 0 !important; }
  .in { position: relative; height: 100%; display: flex; flex-direction: column; justify-content: space-between; padding: 12px; box-sizing: border-box; border-radius: 24px; } .in::before { content: ''; position: absolute; inset: 0; border-radius: inherit; background: linear-gradient(transparent 35%, rgb(0 0 0 / .62)); transition: opacity var(--move); } .slim .in { justify-content: center; } .slim .in::before, .joined .in::before { opacity: 0; }
  .at { position: relative; align-self: flex-start; height: 24px; padding-inline: 8px; border-radius: 99px; font: 700 12px/24px var(--font-sans); background: rgb(10 12 18 / .5); backdrop-filter: blur(6px) saturate(1.3); box-shadow: inset 0 .5px 0 rgb(255 255 255 / .3); }
  .foot { position: relative; display: flex; align-items: flex-end; gap: 12px; } .slim .foot { align-items: center; } .foot > * { flex: none; } .two { flex: 1 1 0; min-width: 0; padding-left: 4px; text-shadow: 0 1px 8px rgb(0 0 0 / .6); } strong { font: 850 20px/24px var(--font-sans); letter-spacing: -.02em; } .two span { color: rgb(255 255 255 / .88); } b { font-weight: 750; color: #fff; padding-right: 4px; }
</style>
