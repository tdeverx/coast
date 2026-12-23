<!-- NEW. Everyone in a small stack, you on top. Press it and it fans out sideways; everyone has their own place
     and always lands in it. Pick someone and it closes with them on top. A locked face steps forward and asks for its PIN. -->
<script lang="ts">
  import Icon from '../components/internal/Icon.svelte'; import Face, { type FacePerson } from './Face.svelte'; import { useMoves } from './feel';
  let { people, value = $bindable(), open = $bindable(false), size = 44, tight = false, label = 'Switch profile' }: { people: (FacePerson & { id: string; lock?: boolean })[]; value: string; open?: boolean; size?: number; tight?: boolean; label?: string } = $props();
  const moves = useMoves(); let asking = $state<string | null>(null), pin = $state(''), W = $state(0), box: HTMLElement;
  const n = $derived(people.length), gap = $derived(Math.max(size + 12, Math.min(size + 40, (W - size) / Math.max(1, n - 1)))), top = $derived(asking ?? value), fanned = $derived(open && !asking);
  const depth = (id: string) => id === top ? 0 : 1 + people.filter(p => p.id !== top).findIndex(p => p.id === id);
  const pose = (id: string, i: number) => { if (fanned) return { x: i * gap, s: 1, o: 1, z: id === value ? 2 : 1 }; const d = depth(id); return { x: tight ? 0 : d * size * .27, s: 1 - d * .13, o: (asking || tight) && d ? 0 : d < 3 ? 1 : 0, z: 9 - d }; };
  $effect(() => { if (!open) { asking = null; pin = ''; } });
  function press(p: (typeof people)[number], e: MouseEvent) {
    if (!open) { open = true; return; } if (asking) { asking = null; pin = ''; return; }
    if (p.id === value) open = false; else if (p.lock) { asking = p.id; pin = ''; } else { value = p.id; open = false; }
    if (!open) (e.currentTarget as HTMLElement).blur();
  }
  function type(v: string) { pin = v.replace(/\D/g, '').slice(0, 4); if (pin.length === 4) setTimeout(() => { if (asking) value = asking; open = false; }, 220); }
</script>
<svelte:window onpointerdown={e => { if (open && !box.contains(e.target as Node)) open = false; }} />
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="stack" class:fanned class:asking={!!asking} bind:this={box} bind:clientWidth={W} style:--s={`${size}px`} data-own-drag={fanned || undefined} onkeydown={e => { if (e.key === 'Escape' && open) { e.stopPropagation(); if (asking) asking = null; else open = false; } }}>
  <div class="row" role="group" aria-label={label}>
    {#each people as p, i (p.id)}{@const at = pose(p.id, i)}<button type="button" data-face={p.id} class:front={p.id === value} tabindex={fanned || p.id === top ? 0 : -1} aria-hidden={!fanned && p.id !== top} aria-pressed={fanned ? p.id === value : undefined} aria-expanded={fanned ? undefined : open} aria-label={!open ? label : asking ? 'Back to everyone' : p.lock && p.id !== value ? `${p.name}, needs a PIN` : p.name}
      style:transform={`translateX(${at.x}px) scale(${at.s})`} style:opacity={at.o} style:z-index={at.z} style:--i={fanned ? i : 0} onclick={e => press(p, e)}><Face person={p} {size} dot={!open && p.id === value} />{#if p.lock && p.id !== value}<b><Icon name="key" /></b>{/if}<strong>{p.name}</strong></button>{/each}
  </div>
  {#if asking}<!-- svelte-ignore a11y_autofocus --><label class="pin" style:left={`${size + 16}px`} in:moves.arrive={{ i: 1 }}><span>{people.find(p => p.id === asking)?.name}</span><input autofocus inputmode="numeric" autocomplete="off" aria-label={`PIN for ${people.find(p => p.id === asking)?.name}`} value={pin} oninput={e => type(e.currentTarget.value)} />{#each [0, 1, 2, 3] as x}<i class:on={pin.length > x}></i>{/each}</label>{/if}
</div>
<style>
  .stack { position: relative; height: var(--s); pointer-events: none; } .row { position: absolute; inset: -8px -8px -28px; padding: 8px; pointer-events: none; } .fanned .row { overflow-x: auto; scrollbar-width: none; pointer-events: auto; }
  button { position: absolute; left: 8px; top: 8px; width: var(--s); height: var(--s); padding: 0; border: 0; background: none; border-radius: 50%; cursor: pointer; pointer-events: auto; transform-origin: 100% 50%; transition: transform var(--move), opacity var(--action-feedback); transition-delay: calc(var(--i) * var(--step) * .6), 0s; box-shadow: 0 0 0 2.5px #0b0e15; } .fanned button { transform-origin: 50%; }
  button::after { content: ''; position: absolute; inset: -4.5px; border-radius: 50%; border: 2.5px solid #fff; opacity: 0; scale: .9; transition: opacity var(--action-feedback), scale var(--move); } .fanned .front::after { opacity: 1; scale: 1; } button :global(.face) { transition: scale var(--move); } button:active :global(.face) { scale: .94; }
  @media (hover: hover) { .stack:not(.fanned, .asking):hover button:not(.front) { translate: 4px 0; } } button { translate: 0 0; } .stack button { transition-property: transform, opacity, translate; }
  strong { position: absolute; left: 50%; top: calc(100% + 7px); translate: -50% 0; font: 650 12px/16px var(--font-sans); color: var(--quiet-ink); opacity: 0; transition: opacity var(--action-feedback); white-space: nowrap; pointer-events: none; } .fanned strong { opacity: 1; } .fanned .front strong { color: #fff; }
  b { position: absolute; right: -4px; bottom: -4px; width: 18px; height: 18px; border-radius: 50%; display: grid; place-items: center; background: #1a1e28; box-shadow: 0 0 0 2px #0b0e15; opacity: 0; transition: opacity var(--action-feedback); } .fanned b { opacity: 1; } b :global(svg) { width: 10px; height: 10px; }
  .pin { position: absolute; inset-block: 0; right: 0; display: flex; align-items: center; gap: 14px; cursor: text; pointer-events: auto; } .pin span { font: var(--page-title, 800 20px/24px var(--font-sans)); margin-right: 8px; } input { position: absolute; inset: 0; opacity: 0; } .pin i { width: 13px; height: 13px; border-radius: 50%; box-shadow: inset 0 0 0 2px rgb(255 255 255 / .8); transition: background var(--action-feedback), scale var(--move); } .pin .on { background: #fff; scale: 1.15; }
</style>
