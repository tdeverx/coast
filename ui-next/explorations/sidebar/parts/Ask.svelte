<!-- NEW. Something that will not wait. Swipe right for yes, left for no, or press.
     A party's plate drains as its time runs out. -->
<script lang="ts">
  import { Spring } from '../../../system/spring.svelte';
  import Plate from '../../shared/Plate.svelte';
  import Face from '../../../system/Face.svelte';
  import Button from '../../../components/Button.svelte';
  import { people } from '../../shared/data';
  import { clock, useHub, type Ask } from '../system/hub.svelte';
  import { useMoves } from '../../../system/feel';
  let { ask, compact = false }: { ask: Ask; compact?: boolean } = $props();
  const hub = useHub(), moves = useMoves(), x = new Spring(0, moves.spring);
  const yes = $derived(ask.kind === 'party' ? 'Join' : 'Accept');
  let start = 0, dragging = $state(false), last = 0, speed = 0;
  function down(e: PointerEvent) { if ((e.target as HTMLElement).closest('button')) return; start = last = e.clientX; dragging = true; speed = 0; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }
  function move(e: PointerEvent) { if (!dragging) return; speed = e.clientX - last; last = e.clientX; const d = e.clientX - start; x.set(Math.sign(d) * Math.min(Math.abs(d), 96 + Math.max(0, Math.abs(d) - 96) * .3), { instant: true }); }
  function up() { if (!dragging) return; dragging = false; const go = Math.abs(x.current) > 88 || Math.abs(speed) > 14 && Math.abs(x.current) > 24; if (go) { const right = x.current > 0; x.target = right ? 460 : -460; setTimeout(() => hub.answer(ask, right), 110); } else x.target = 0; }
</script>
<div class="ask" class:dragging>
  <span class="reveal yes" style:opacity={Math.min(1, x.current / 72)}>{yes}</span><span class="reveal no" style:opacity={Math.min(1, -x.current / 72)}>Decline</span>
  <div class="slide" style:translate={`${x.current}px 0`} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} role="group" aria-label={ask.text}>
    <Plate art={ask.title} tint={ask.kind === 'party' ? 'linear-gradient(100deg, rgb(205 116 10 / .62), rgb(255 188 41 / .34) 60%, transparent)' : undefined} strength={ask.kind === 'party' ? .55 : .8}>
      {#if ask.seconds !== undefined}<i class="drain" style:--left={ask.seconds / (ask.total ?? 300)}></i>{/if}
      <div class="body" class:compact>
        <Face person={people[ask.who]} size={40} dot={false} />
        <span class="two"><strong>{ask.text}</strong><span>{ask.line}</span></span>
        {#if ask.seconds !== undefined}<b class="nums">{clock(ask.seconds)}</b>{/if}
        <div class="acts">
          {#if compact}<Button actionSize="small" iconShape="circle" contentSpec={{ icon: ask.kind === 'party' ? 'party' : 'check', label: `${yes}, ${ask.text}` }} onclick={() => hub.answer(ask, true)} />{:else}<Button actionSize="small" contentSpec={{ text: yes, icon: 'party' }} onclick={() => hub.answer(ask, true)} />{/if}
          <Button actionSize="small" iconShape="circle" contentSpec={{ icon: 'close', label: `Decline, ${ask.text}` }} onclick={() => hub.answer(ask, false)} />
        </div>
      </div>
    </Plate>
  </div>
</div>
<style>
  .ask { position: relative; touch-action: pan-y; }
  .slide { position: relative; cursor: grab; } .dragging .slide { cursor: grabbing; }
  .reveal { position: absolute; inset-block: 0; display: grid; place-items: center; font: var(--heading); opacity: 0; } .yes { left: 18px; color: var(--live); } .no { right: 18px; color: var(--alert); }
  .drain { position: absolute; inset: 0; border-radius: var(--glass-surface-radius); overflow: hidden; } .drain::after { content: ''; position: absolute; left: 0; bottom: 0; height: 2px; width: calc(var(--left) * 100%); background: var(--invite-gold); transition: width 1s linear; }
  .body { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 12px; padding: 8px; }
  .acts { grid-column: 1 / -1; display: flex; gap: 8px; } .body:not(.compact) .acts { > :global(:first-child) { flex: 1; } :global(.button:first-child) { width: 100%; } }
  .compact { grid-template-columns: auto minmax(0, 1fr) auto auto; } .compact .acts { grid-column: 3; gap: 4px; } .compact:has(b) .acts { grid-column: 4; }
  b { font: 750 14px/20px var(--font-sans); padding-right: 6px; color: #ffe2a6; }
  .two :is(strong, span) { text-shadow: 0 1px 6px rgb(0 0 0 / .4); }
</style>
