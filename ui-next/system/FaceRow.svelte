<!-- NEW. A row of faces to switch between. Nobody ever moves: the outline travels to who you pick.
     Past the width it becomes a grid. A locked face asks for its PIN underneath, in place. -->
<script lang="ts">
  import Icon from '../components/internal/Icon.svelte'; import Face, { type FacePerson } from './Face.svelte'; import { useMoves } from './feel';
  let { people, value = $bindable(), size = 56, label }: { people: (FacePerson & { id: string; lock?: boolean })[]; value: string; size?: number; label: string } = $props();
  const moves = useMoves(); let asking = $state<string | null>(null), pin = $state(''), row: HTMLElement, spot = $state({ x: 0, y: 0, ready: false });
  const marked = $derived(asking ?? value);
  function place() { const n = row?.querySelector<HTMLElement>(`[data-face="${marked}"] .pic`); if (!n) return; const a = n.getBoundingClientRect(), b = row.getBoundingClientRect(); spot = { x: a.left - b.left, y: a.top - b.top, ready: true }; }
  $effect(() => { marked; place(); const o = new ResizeObserver(place); o.observe(row); return () => o.disconnect(); });
  const pick = (p: (typeof people)[number]) => { pin = ''; if (p.lock && p.id !== value) asking = asking === p.id ? null : p.id; else { asking = null; value = p.id; } };
  function type(v: string) { pin = v.replace(/\D/g, '').slice(0, 4); if (pin.length === 4) setTimeout(() => { if (asking) value = asking; asking = null; pin = ''; }, 220); }
</script>
<div class="faces" role="group" aria-label={label} bind:this={row} style:--s={`${size}px`}>
  <i class="mark" class:ready={spot.ready} class:dash={!!asking} style:translate={`${spot.x}px ${spot.y}px`}></i>
  {#each people as p (p.id)}<button type="button" data-face={p.id} aria-pressed={value === p.id} aria-label={p.lock && value !== p.id ? `${p.name}, needs a PIN` : p.name} onclick={() => pick(p)}><span class="pic"><Face person={p} {size} dot={false} />{#if p.lock && value !== p.id}<b><Icon name="key" /></b>{/if}</span><strong>{p.name}</strong></button>{/each}
</div>
{#if asking}<!-- svelte-ignore a11y_autofocus --><label class="pin" transition:moves.fold={{ gap: 0 }}><input autofocus inputmode="numeric" autocomplete="off" aria-label={`PIN for ${people.find(p => p.id === asking)?.name}`} value={pin} oninput={e => type(e.currentTarget.value)} />{#each [0, 1, 2, 3] as n}<i class:on={pin.length > n}></i>{/each}</label>{/if}
<style>
  .faces { position: relative; display: grid; grid-template-columns: repeat(auto-fit, minmax(var(--s), 1fr)); gap: 12px 8px; } button { display: grid; justify-items: center; gap: 8px; padding: 0; border: 0; background: none; cursor: pointer; min-width: 0; } .pic { position: relative; display: block; border-radius: 50%; transition: scale var(--move); }
  strong { font: 650 12px/16px var(--font-sans); color: var(--quiet-ink); transition: color var(--action-feedback); } [aria-pressed=true] strong { color: #fff; } button:active .pic { scale: .94; }
  .mark { position: absolute; top: 0; left: 0; width: var(--s); height: var(--s); border-radius: 50%; box-shadow: 0 0 0 2px #05070c, 0 0 0 4.5px #fff; opacity: 0; pointer-events: none; } .ready { opacity: 1; transition: translate var(--move), box-shadow var(--action-feedback); } .dash { box-shadow: 0 0 0 2px #05070c, 0 0 0 4.5px rgb(255 255 255 / .5); }
  b { position: absolute; right: -3px; bottom: -3px; width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; background: #1a1e28; box-shadow: 0 0 0 2px #05070c; } b :global(svg) { width: 11px; height: 11px; }
  .pin { position: relative; display: flex; justify-content: center; align-items: center; gap: 16px; height: 52px; cursor: text; } input { position: absolute; inset: 0; opacity: 0; } .pin i { width: 14px; height: 14px; border-radius: 50%; box-shadow: inset 0 0 0 2px rgb(255 255 255 / .8); transition: background var(--action-feedback), scale var(--move); } .pin .on { background: #fff; scale: 1.15; }
</style>
