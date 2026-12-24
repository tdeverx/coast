<!-- The hub's header. The pile of faces is the way in to switching; where the dial then opens is what the takes disagree about. -->
<script lang="ts">
  import FacePile from '../../../system/FacePile.svelte'; import Button from '../../../components/Button.svelte'; import { useMoves } from '../../../system/feel'; import { household, people } from '../../shared/data'; import { useCoast } from '../coast.svelte'; import Who from './Who.svelte'; import Scene from './Scene.svelte';
  const coast = useCoast(), moves = useMoves(); let at = $state(0); const word = { online: 'Online', away: 'Away', busy: 'Busy', offline: 'Hidden' };
  function pile(e: MouseEvent) { if (coast.take.faces === 'page') coast.side.go({ kind: 'faces' }, e); else if (coast.take.faces === 'full') coast.picking = true; else coast.unfolded = !coast.unfolded; }
</script>
<div class="top" class:open={coast.unfolded}>
  {#if coast.unfolded}<div class="scene" in:moves.pop={{ from: 1 }} out:moves.pop={{ from: 1 }}><Scene {at} /></div>{/if}
  <header>{#if coast.unfolded}<span class="fill" in:moves.pop><Button actionSize="regular" contentSpec={{ text: 'Done', icon: 'check' }} onclick={() => coast.unfolded = false} /></span>
    {:else}<span in:moves.pop><FacePile people={household.map(p => p.id === coast.profile ? { ...p, status: coast.status } : { ...p, status: 'offline' as const })} value={coast.profile} onclick={pile} /></span><span class="two fill"><strong>{people[coast.profile]?.name ?? coast.me.name}</strong><span>{word[coast.status]}</span></span>{/if}
    {#if coast.take.home !== 'tabs'}<span class="bell"><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'bell', label: coast.unread ? `Activity, ${coast.unread} new` : 'Activity' }} onclick={e => coast.side.go({ kind: 'activity' }, e)} />{#if coast.unread}<em class="nums">{coast.unread}</em>{/if}</span>{/if}
    <Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'settings', label: 'Settings' }} onclick={e => coast.side.go({ kind: 'settings' }, e)} /><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'close', label: 'Close your hub' }} onclick={() => coast.right = false} /></header>
  {#if coast.unfolded}<div class="who" in:moves.fold out:moves.fold><Who bind:at size={104} ondone={() => coast.unfolded = false} /></div>{/if}
</div>
<style>
  .top { position: relative; isolation: isolate; } header { display: flex; align-items: center; gap: 8px; min-height: 44px; } .fill { flex: 1; } .two { padding-left: 4px; } .two strong { font: 850 20px/24px var(--font-sans); letter-spacing: -.02em; }
  .scene { position: absolute; z-index: -1; inset: -24px calc(-1 * var(--hub-gutter)) -28px; overflow: hidden; mask-image: linear-gradient(to right, transparent, #000 38%), linear-gradient(#000 45%, transparent); mask-composite: intersect; filter: brightness(.6); } .who { padding-top: 16px; }
  .bell { position: relative; } em { position: absolute; z-index: 1; top: -4px; right: -4px; min-width: 18px; height: 18px; border-radius: 9px; background: var(--accent); color: #0a1024; font: 750 11px/18px var(--font-sans); text-align: center; pointer-events: none; }
</style>
