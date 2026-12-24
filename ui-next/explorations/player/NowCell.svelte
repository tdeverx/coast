<!-- What is on, as a cell. The pill opens into it, and it keeps the top of the hub. The picture is live. -->
<script lang="ts">
  import Button from '../../components/Button.svelte'; import Faces from '../../system/Faces.svelte'; import Copy from './Copy.svelte'; import Disc from './Disc.svelte'; import Time from './Time.svelte'; import { slot, type Slot } from './slots'; import { people, wide } from '../shared/data'; import { usePlayer } from './player.svelte';
  let { where }: { where: Slot } = $props(); const p = usePlayer(), n = $derived(p.now!);
</script>
<div class="cell" class:song={!p.film} class:flying={p.flying}>
  {#if p.film}<span class="slot" {@attach slot(where)}><Copy /></span>{:else}<img class="slot" src={wide(n.id)} alt="" />{/if}<i class="shade"></i>
  <button type="button" class="hit" aria-label="Open the player" onclick={() => p.full_()}></button>
  {#if n.party}<span class="with"><Faces list={[people.joss, people.devi]} size={28} /></span>{/if}
  <div class="foot">{#if !p.film}<span class="disc" {@attach slot(where)}><Disc id={n.id} size={56} spin={p.spin} /></span>{/if}<Time look={false} />
    <span class="acts">{#if !n.party}<Button actionSize="regular" iconShape="circle" contentSpec={{ icon: n.playing ? 'pause' : 'play', label: n.playing ? 'Pause' : 'Play' }} onclick={() => p.toggle()} /><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'stop', label: 'Stop' }} onclick={() => p.end()} />{:else}<Button actionSize="regular" contentSpec={{ text: 'Leave', icon: 'logout' }} onclick={() => p.end()} />{/if}</span></div>
</div>
<style>
  .cell { position: relative; height: 202px; border-radius: 24px; isolation: isolate; overflow: hidden; } .song { height: 96px; } .slot { position: absolute; inset: 0; border-radius: 24px; overflow: hidden; } img { width: 100%; height: 100%; object-fit: cover; } .shade { position: absolute; inset: 0; border-radius: inherit; pointer-events: none; background: linear-gradient(transparent 40%, rgb(0 0 0 / .72)); box-shadow: inset 0 0 0 1px rgb(255 255 255 / .14), inset 0 1.5px 1px -.5px rgb(255 255 255 / .5); } .song .shade { background: linear-gradient(90deg, rgb(0 0 0 / .7), rgb(0 0 0 / .3)); }
  .hit { position: absolute; inset: 0; border: 0; background: none; cursor: pointer; border-radius: inherit; } .foot { position: absolute; inset: auto 12px 10px 16px; display: flex; align-items: center; gap: 12px; } .song .foot { inset: 0 12px 0 16px; } .acts { display: flex; gap: 6px; } .with { position: absolute; top: 12px; left: 12px; pointer-events: none; } .disc { border-radius: 50%; pointer-events: none; }
  .foot, .shade, .with { transition: opacity var(--action-feedback); } .flying :is(.slot, .disc) { opacity: 0; } .flying.song img.slot { opacity: 1; }
</style>
