<!-- NEW. Everyone in a line, nearest first. You are at the left, large and sharp; the rest trail off to the right,
     smaller and out of focus. Press one or drag the line and they come forward. A locked face asks for its PIN where its name goes.
     Pressing the face in front opens what is underneath. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte'; import { Spring } from './spring.svelte'; import { useMoves } from './feel'; import Icon from '../components/internal/Icon.svelte';
  type One = { id: string; name: string; face: string; lock?: boolean };
  let { people, value, onchange, at = $bindable(0), open = $bindable(false), size = 56, name, line = '', mark, end, children }: { people: One[]; value: string; onchange: (id: string) => void; at?: number; open?: boolean; size?: number; name?: string; line?: string; mark?: string; end?: Snippet; children?: Snippet } = $props();
  const moves = useMoves(), n = untrack(() => people.length), turn = new Spring(untrack(() => people.findIndex(p => p.id === value)), moves.spring);
  const wrap = (x: number) => ((x % n) + n) % n, front = $derived(people[wrap(Math.round(turn.current))]);
  let start = 0, base = 0, last = 0, speed = 0, on = false, moved = false, pin = $state(''), asking = $state(false), wait: ReturnType<typeof setTimeout>;
  $effect(() => { at = turn.current; }); $effect(() => () => clearTimeout(wait));
  // Changed from somewhere else: bring them forward here too.
  $effect(() => { const i = people.findIndex(p => p.id === value); untrack(() => { if (i >= 0 && !asking && wrap(Math.round(turn.target)) !== i) turn.target = Math.round(turn.target) + gap(i); }); });
  const gap = (i: number) => { const d = wrap(i - Math.round(turn.target)); return d > n / 2 ? d - n : d; };
  const step = .74, across = (d: number) => size * (1 - step ** d) / (1 - step) + d * 5;
  // The one who leaves goes out to the left, and turns up again at the far end of the line.
  function place(i: number) {
    const d = wrap(i - turn.current), gone = n - d;
    if (gone < .5) return { x: -gone * size * .9, k: 1, soft: 0, seen: 1 - gone * 2, z: 9 };
    const seen = Math.max(.35, 1 - d * .16); return { x: across(d), k: step ** d, soft: Math.min(1, d) * (1 + d * .55), seen: gone < 1 ? seen * (gone - .5) * 2 : seen, z: 9 - Math.round(d) };
  }
  function land(to: number) { turn.target = to; const p = people[wrap(to)]; pin = ''; asking = !!p.lock && p.id !== value; clearTimeout(wait); if (!asking && p.id !== value) wait = setTimeout(() => onchange(p.id), moves.duration * .45); }
  function down(e: PointerEvent) { on = true; moved = false; start = last = e.clientX; base = turn.current; speed = 0; }
  function move(e: PointerEvent) { if (!on) return; if (Math.abs(e.clientX - start) > 4) moved = true; speed = e.clientX - last; last = e.clientX; if (moved) turn.set(base - (e.clientX - start) / (size * .9), { instant: true }); }
  function up() { if (!on) return; on = false; if (moved) land(Math.round(turn.current - speed / 26)); }
  function press(i: number) { if (moved) return; const d = wrap(i - Math.round(turn.target)); if (d) land(Math.round(turn.target) + d); else if (!asking) open = !open; }
  function type(v: string) { pin = v.replace(/\D/g, '').slice(0, 4); if (pin.length === 4) setTimeout(() => { asking = false; pin = ''; onchange(front.id); }, 220); }
  const ready = (node: HTMLElement) => node.focus({ preventScroll: true });
</script>
<svelte:window onpointermove={move} onpointerup={up} onpointercancel={up} />
<div class="whole" style:--d={`${size}px`}>
  <div class="top">
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div class="line" data-own-drag role="group" aria-label="Switch profile" onpointerdown={down} onkeydown={e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); e.stopPropagation(); land(Math.round(turn.target) + d); } }}>
      {#each people as p, i (p.id)}{@const s = place(i)}<button type="button" aria-label={p.id === front.id ? `${p.name}, in front` : p.lock ? `Switch to ${p.name}, needs a PIN` : `Switch to ${p.name}`} aria-expanded={p.id === front.id ? open : undefined} style:transform={`translateX(${s.x}px) scale(${s.k})`} style:z-index={s.z} style:opacity={s.seen} style:--soft={`${s.soft / s.k}px`} onclick={() => press(i)}><img src={p.face} alt="" draggable="false" />{#if mark && p.id === value && p.id === front.id}<i data-s={mark}></i>{/if}</button>{/each}
    </div>{@render end?.()}
  </div>
  {#if asking}<label class="pin" in:moves.pop><strong>{front.name}</strong><input use:ready inputmode="numeric" autocomplete="off" aria-label={`PIN for ${front.name}`} value={pin} oninput={e => type(e.currentTarget.value)} onkeydown={e => { if (e.key === 'Escape') { e.stopPropagation(); land(Math.round(turn.target) + gap(people.findIndex(p => p.id === value))); } }} />{#each [0, 1, 2, 3] as x}<b class:on={pin.length > x}></b>{/each}</label>
  {:else}{#key front.id}<button class="name" type="button" aria-expanded={open} onclick={() => open = !open} in:moves.arrive={{ y: 8 }}><strong>{front.id === value && name ? name : front.name}</strong>{#if front.id === value}<span>{line}</span><u class:open><Icon name="chevronsUpDown" /></u>{/if}</button>{/key}{/if}
  {#if open && !asking}<div class="under" in:moves.fold out:moves.fold>{@render children?.()}</div>{/if}
</div>
<style>
  .whole { display: grid; } .top { display: flex; align-items: flex-start; gap: 8px; } .line { position: relative; flex: 1; min-width: 0; height: var(--d); touch-action: pan-y; cursor: grab; user-select: none; } .line:active { cursor: grabbing; }
  .line button { position: absolute; left: 0; top: 0; width: var(--d); height: var(--d); padding: 0; border: 0; border-radius: 50%; background: none; cursor: inherit; transform-origin: 0 50%; } .line img { width: 100%; height: 100%; display: block; border-radius: 50%; filter: blur(var(--soft)); transition: filter var(--action-feedback); }
  .line button:focus-visible img { filter: none; } @media (hover: hover) { .line button:hover img { filter: none; } }
  i { position: absolute; right: 0; bottom: 0; width: 14px; height: 14px; border-radius: 50%; background: var(--live); box-shadow: 0 0 0 2.5px rgb(8 10 15 / .9); } i[data-s=away] { background: var(--rating); } i[data-s=busy] { background: var(--alert); } i[data-s=offline] { display: none; }
  .name, .pin { display: flex; align-items: center; gap: 8px; height: 40px; justify-self: start; padding: 4px 0 0 2px; border: 0; background: none; color: inherit; cursor: pointer; text-shadow: 0 1px 10px rgb(0 0 0 / .5); } strong { font: 850 24px/32px var(--font-sans); letter-spacing: -.03em; } .name span { font: var(--detail); color: rgb(255 255 255 / .8); padding-top: 4px; } u { display: grid; opacity: .6; padding-top: 4px; } u :global(svg) { width: 14px; height: 14px; }
  .pin { position: relative; gap: 12px; } input { position: absolute; inset: 0; opacity: 0; } b { width: 12px; height: 12px; border-radius: 50%; box-shadow: inset 0 0 0 2px #fff; transition: scale var(--move), background var(--action-feedback); } .on { background: #fff; scale: 1.2; } .under { padding-top: 8px; justify-self: start; }
</style>
