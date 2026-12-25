<!-- The party in the sidebar: asked, or in it. An invite is the usual bar. Once you are in, the full sidebar's grows into the tall card
     with everyone in it; in the panel, and on See more, everyone is above it as circles and it stays a bar. Pressing it anywhere is See more too. -->
<script lang="ts">
  import Plate from '../shared/Plate.svelte'; import Face from '../../system/Face.svelte'; import Tall from './Tall.svelte'; import Button from '../../components/Button.svelte'; import { useMoves } from '../../system/feel'; import { party as film, titles } from '../shared/data'; import { clock, useNav } from '../sidebar/system/hub.svelte'; import { someone, time, useParty } from './party.svelte';
  let { bare, full = false, heads = false }: { /** Once you are in, everyone stands in it, above the text. */ heads?: boolean; /** On the page See more opens, so it leads nowhere further. */ full?: boolean; /** Its picture is somewhere else right now. */ bare: boolean } = $props();
  const party = useParty(), nav = useNav(), moves = useMoves(), name = titles[film.title].name;
  const card = $derived(heads && party.joined);
  const press = (e: MouseEvent) => { if (party.joined) party.see(e); else nav.go({ kind: 'party' }, e); };
  const when = $derived(party.joined ? time(party.at) : party.invite?.seconds ? clock(party.invite.seconds) : 'Now');
</script>
{#snippet acts()}{#if !full}<Button actionSize="badge" contentSpec={{ text: 'See more' }} onclick={e => party.see(e)} />{/if}<span class="leave"><Button actionSize="badge" iconShape="circle" intent="destructive" contentSpec={{ icon: 'logout', label: 'Leave' }} onclick={() => party.leave()} /></span>{/snippet}
<div class="cell" class:card class:joined={party.joined} class:bare={bare && (!party.joined || heads)} bind:this={party.cell}>
  {#if card}<div class="take" in:moves.pop out:moves.pop><Tall film={film.title} who={party.everyone} open label={`${name}, ${party.with}`} onclick={press}>{#snippet line()}<b class="nums">{when}</b> {party.with}{/snippet}{@render acts()}</Tall></div>
  {:else}<div class="take" in:moves.pop out:moves.pop><Plate art={film.title} strength={.95} radius="24px" label={party.joined ? `${name}, ${party.with}` : `${name}, ${party.invite?.text}`} onclick={full ? undefined : press}><div class="in">
    {#if !party.joined}<Face person={someone(film.host)} size={40} ring={false} />{/if}
    <span class="two"><strong>{name}</strong><span><b class="nums">{when}</b> {party.joined ? party.with : party.invite?.text}</span></span>
    {#key party.joined}<span class="acts" in:moves.pop>{#if party.joined}{@render acts()}{:else}<Button actionSize="badge" contentSpec={{ text: 'Join' }} onclick={() => party.joined = true} />{/if}</span>{/key}
  </div></Plate></div>{/if}
</div>
<style>
  .cell { position: relative; height: var(--row); transition: height var(--move); } .card { height: 200px; } .take { position: absolute; inset: 0 0 auto; }
  .bare :global(.under img) { opacity: 0 !important; }
  .in { display: flex; align-items: center; gap: 12px; height: var(--row); padding-inline: 8px 12px; } .joined .in { padding-left: 16px; } .in > * { flex: none; } .acts { display: flex; align-items: center; gap: 8px; } .leave { --button-persistent-fill: color-mix(in srgb, var(--danger) 28%, transparent); } .two { flex: 1 1 0; min-width: 0; text-shadow: 0 1px 6px rgb(0 0 0 / .45); } b { font-weight: 750; color: #fff; padding-right: 4px; }
</style>
