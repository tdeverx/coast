<!-- NEW. Faces on a dial with weight. Flick it and it finds someone; arrow keys turn it one at a time.
     A locked face asks for its PIN underneath, where its name is. Pressing the face in front says you are done. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte'; import { Spring } from './spring.svelte'; import { useMoves } from './feel'; import Icon from '../components/internal/Icon.svelte';
  type One = { id: string; name: string; face: string; lock?: boolean };
  let { people, value, onchange, ondone, at = $bindable(0), size = 120, children }: { people: One[]; value: string; onchange: (id: string) => void; ondone?: () => void; at?: number; size?: number; children?: Snippet } = $props();
  const moves = useMoves(), n = untrack(() => people.length), dial = new Spring(untrack(() => people.findIndex(p => p.id === value)), moves.spring);
  const wrap = (x: number) => ((x % n) + n) % n;
  let start = 0, base = 0, on = false, moved = false, speed = 0, last = 0, pin = $state(''), asking = $state(false), wait: ReturnType<typeof setTimeout>;
  const front = $derived(people[wrap(Math.round(dial.current))]);
  $effect(() => { at = dial.current; });
  $effect(() => () => clearTimeout(wait));
  const off = (i: number) => { const d = wrap(i - dial.current); return d > n / 2 ? d - n : d; };
  const place = (d: number) => { const a = Math.abs(d), near = Math.min(1, a), far = Math.max(0, a - 1); return `translateX(${Math.sign(d) * (near * .93 + far * .56) * size}px) scale(${1 - near * .46 - far * .1})`; };
  function land(to: number) { dial.target = to; const p = people[wrap(to)]; pin = ''; asking = !!p.lock && p.id !== value; clearTimeout(wait); if (!asking && p.id !== value) wait = setTimeout(() => onchange(p.id), moves.duration * .45); }
  function down(e: PointerEvent) { on = true; moved = false; start = last = e.clientX; base = dial.current; speed = 0; }
  function move(e: PointerEvent) { if (!on) return; if (Math.abs(e.clientX - start) > 4) moved = true; speed = e.clientX - last; last = e.clientX; if (moved) dial.set(base - (e.clientX - start) / (size * 1.1), { instant: true }); }
  function up() { if (!on) return; on = false; if (moved) land(Math.round(dial.current - speed / 26)); }
  function press(i: number) { if (moved) return; const d = Math.round(off(i)); if (!d && !asking) ondone?.(); else land(Math.round(dial.target) + d); }
  function type(v: string) { pin = v.replace(/\D/g, '').slice(0, 4); if (pin.length === 4) setTimeout(() => { asking = false; pin = ''; onchange(front.id); }, 220); }
  const ready = (node: HTMLElement) => node.focus({ preventScroll: true });
</script>
<svelte:window onpointermove={move} onpointerup={up} onpointercancel={up} />
<div class="whole" style:--d={`${size}px`}>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="dial" data-own-drag role="group" aria-label="Profiles" onpointerdown={down} onkeydown={e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); e.stopPropagation(); land(Math.round(dial.target) + d); } }}>
    {#each people as p, i (p.id)}{@const d = off(i)}{@const a = Math.abs(d)}<button type="button" tabindex={a < .5 ? 0 : -1} data-front={a < .5 ? '' : undefined} aria-pressed={value === p.id} aria-label={p.lock && p.id !== value ? `${p.name}, needs a PIN` : p.name} style:transform={place(d)} style:z-index={10 - Math.round(a * 3)} style:opacity={Math.max(0, Math.min(1, 3 - a))} onclick={() => press(i)}><img src={p.face} alt="" draggable="false" style:filter={`brightness(${1 - Math.min(1, a) * .4})`} />{#if p.lock && value !== p.id}<i><Icon name="key" /></i>{/if}</button>{/each}
  </div>
  <div class="under">{#key front.id}<h1 in:moves.pop>{front.name}</h1>{/key}
    <div class="slot">{#if asking}<label class="pin" in:moves.pop><input use:ready inputmode="numeric" autocomplete="off" aria-label={`PIN for ${front.name}`} value={pin} oninput={e => type(e.currentTarget.value)} />{#each [0, 1, 2, 3] as x}<b class:on={pin.length > x}></b>{/each}</label>{:else}{@render children?.()}{/if}</div></div>
</div>
<style>
  .whole { display: grid; } .dial { position: relative; height: calc(var(--d) + 12px); touch-action: pan-y; cursor: grab; user-select: none; } .dial:active { cursor: grabbing; }
  button { position: absolute; left: calc(50% - var(--d) / 2); top: 4px; width: var(--d); height: var(--d); border-radius: 50%; border: 0; padding: 0; background: none; cursor: inherit; } img { width: 100%; height: 100%; border-radius: 50%; display: block; box-shadow: 0 0 0 3px rgb(255 255 255 / .9), 0 16px 40px rgb(0 0 0 / .45); }
  i { position: absolute; right: 2%; bottom: 2%; width: 28%; aspect-ratio: 1; border-radius: 50%; background: #fff; color: #000; display: grid; place-items: center; } i :global(svg) { width: 55%; height: 55%; }
  .under { display: grid; justify-items: center; gap: 12px; } h1 { font: 850 28px/32px var(--font-sans); letter-spacing: -.03em; text-shadow: 0 2px 14px rgb(0 0 0 / .4); } .slot { min-height: 40px; display: grid; place-items: center; }
  .pin { position: relative; display: flex; gap: 16px; height: 40px; align-items: center; } input { position: absolute; inset: 0; opacity: 0; } .pin b { width: 14px; height: 14px; border-radius: 50%; box-shadow: inset 0 0 0 2px #fff; transition: scale var(--move), background var(--action-feedback); } .pin .on { background: #fff; scale: 1.2; }
</style>
