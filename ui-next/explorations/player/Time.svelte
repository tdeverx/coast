<!-- The timeline from Coast's player: the name steps aside for the times when you come near, and the line fills out.
     New: it is cut where the film is, friends stand where they got to, and it shows you the moment before you go there. -->
<script lang="ts">
  import Copy from './Copy.svelte'; import Face from '../../system/Face.svelte'; import { people } from '../shared/data'; import { chapters, clock, season } from './library'; import { usePlayer } from './player.svelte';
  let { look = true, big = false, onname }: { /** Show the moment under the pointer. */ look?: boolean; big?: boolean; onname?: () => void } = $props();
  const p = usePlayer(); let near = $state<number | null>(null), hold = $state<number | null>(null), box = $state<HTMLElement>(), wide = $state(0);
  const n = $derived(p.now!), s = $derived(p.shelf!), at = $derived(hold ?? n.at), v = $derived(at / n.length);
  const line = $derived(p.led ? 'Joss is hosting' : s.kind === 'show' ? `${s.name}, S${season(s)} E${n.i + 1}` : s.of);
  const cuts = $derived(n.kind === 'film' ? chapters(n.length) : [0, n.length]);
  const riders = $derived(!p.led && n.kind === 'film' ? s.kind === 'show' ? [{ id: 'mira', at: .71 }, { id: 'theo', at: .34 }] : [{ id: 'theo', at: .88 }] : []);
  const spot = (e: PointerEvent) => { const r = box!.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * n.length; };
  function put(x: number) { hold = x; p.held = true; p.t = x; p.wake(); }
  function drop() { if (hold !== null) { p.seek(hold); hold = null; } p.held = false; }
</script>
<div class="time" class:small={!!onname} class:big class:held={hold !== null} class:led={p.led}>
  <button type="button" class="words" tabindex={onname ? 0 : -1} disabled={!onname} aria-label={onname ? 'Open the player' : undefined} onclick={onname}><span class="two"><strong>{n.track}</strong><span>{line}</span></span></button>
  <div class="zone" bind:this={box} bind:clientWidth={wide} role="presentation" onpointermove={e => { if (e.pointerType !== 'touch') { near = spot(e); p.looking = look; } }} onpointerleave={() => { near = null; p.looking = false; }}>
    <span class="nums from">{clock(at)}</span><span class="nums to">−{clock(n.length - at)}</span>
    <div class="line">{#each cuts.slice(0, -1) as c, i}<i style:flex={cuts[i + 1] - c} style:--f={Math.max(0, Math.min(1, (at - c) / (cuts[i + 1] - c)))}></i>{/each}</div>
    {#if wide > 200}{#each riders as r (r.id)}<span class="rider" style:left={`${r.at * 100}%`} title={`${people[r.id].name} got to here`}><Face person={people[r.id]} size={20} dot={false} /></span>{/each}{/if}
    <input type="range" min="0" max={Math.floor(n.length)} step="1" value={Math.floor(at)} disabled={p.led} aria-label="Playback position" aria-valuetext={`${clock(at)} of ${clock(n.length)}`}
      oninput={e => put(+e.currentTarget.value)} onchange={drop} onpointerup={drop} onpointercancel={drop} onblur={drop} />
    {#if look && n.kind === 'film' && near !== null && hold === null && !p.led}<div class="peek" style:left={`${Math.max(88 / wide, Math.min(1 - 88 / wide, near / n.length)) * 100}%`}><Copy at={() => near} /><b class="nums">{clock(near)}</b></div>{/if}
  </div>
</div>
<style>
  .time { position: relative; flex: 1; min-width: 0; height: 44px; } .words { position: absolute; inset: 0 0 8px; border: 0; background: none; padding: 0; display: flex; align-items: center; text-align: start; transition: opacity var(--action-feedback), translate var(--move); } .words:disabled { opacity: 1; } .words .two { width: 100%; } .words:not(:disabled) { cursor: pointer; z-index: 1; bottom: 8px; } .words strong, .words span { text-shadow: 0 1px 6px rgb(0 0 0 / .45); } .words .two span { color: rgb(255 255 255 / .8); }
  .zone { position: absolute; inset: 0; } /* Small, the name is a way in, so only the line itself is for seeking. */ .small { pointer-events: none; } .small .words, .small .zone { pointer-events: auto; } .small .zone { top: auto; height: 18px; z-index: 2; } input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; touch-action: none; } .led input { cursor: default; }
  .from, .to { position: absolute; bottom: 17px; font: 650 13px/18px var(--font-sans); opacity: 0; translate: 0 4px; transition: opacity var(--action-feedback), translate var(--move); pointer-events: none; text-shadow: 0 1px 6px rgb(0 0 0 / .45); } .from { left: 0; } .to { right: 0; }
  .line { position: absolute; inset: auto 0 3px; height: 3px; display: flex; gap: 2px; pointer-events: none; transition: height var(--move); } .line i { position: relative; min-width: 2px; border-radius: 9px; background: rgb(255 255 255 / .28); overflow: hidden; } .line i::after { content: ''; position: absolute; inset: 0; background: #fff; border-radius: inherit; width: calc(var(--f) * 100%); }
  .rider { position: absolute; bottom: 12px; translate: -50% 6px; opacity: 0; transition: opacity var(--action-feedback), translate var(--move); border-radius: 50%; box-shadow: 0 0 0 2px rgb(8 10 15 / .7); }
  .peek { position: absolute; bottom: 60px; width: 176px; aspect-ratio: 16/9; translate: -50% 0; border-radius: 12px; overflow: hidden; pointer-events: none; background: #0b0e15; box-shadow: 0 16px 40px rgb(0 0 0 / .55); z-index: 3; } .peek::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 1px rgb(255 255 255 / .2), inset 0 1.5px 1px -.5px rgb(255 255 255 / .5); } .peek b { position: absolute; z-index: 1; inset: auto 0 6px; text-align: center; font: 750 13px/18px var(--font-sans); text-shadow: 0 1px 6px #000; }
  .held { .words { opacity: 0; translate: 0 -4px; } .from, .to { opacity: 1; translate: 0; } .line { height: 8px; } }
  @media (hover: hover) { .time:has(.zone:hover), .time:has(input:focus-visible) { .words { opacity: 0; translate: 0 -4px; pointer-events: none; } .from, .to { opacity: 1; translate: 0; } .line { height: 8px; } .rider { opacity: 1; translate: -50% 0; } } .time.led:has(.zone:hover) .line { height: 3px; } }
  /* With a finger there is no coming near, so on the full player the times are simply there. */
  @media (hover: none) { .big { .words { display: none; } .from, .to { opacity: 1; translate: 0; } .line { height: 8px; } .rider { opacity: 1; translate: -50% -22px; } } }
  .time:has(input:focus-visible) .line { outline: var(--focus-ring); outline-offset: 4px; border-radius: 9px; }
</style>
