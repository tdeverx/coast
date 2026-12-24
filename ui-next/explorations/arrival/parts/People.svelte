<!-- Everyone in the home, in one row that never wraps. Pick someone and they come to the middle; the rest step back. -->
<script lang="ts">
  import Icon from '../../../components/internal/Icon.svelte'; import { household } from '../../shared/data'; import { useArrival } from '../arrival.svelte';
  let { size = 112, middle = true }: { size?: number; middle?: boolean } = $props(); const a = useArrival(); let row: HTMLElement, move = $state<Record<string, number>>({});
  function press(id: string, e: MouseEvent) { const b = (e.currentTarget as HTMLElement).getBoundingClientRect(), r = row.getBoundingClientRect(); move = { [id]: middle ? r.left + r.width / 2 - b.left - b.width / 2 : 0 }; a.pick(id); }
</script>
<svelte:window onkeydown={e => { if (e.key === 'Escape' && a.picked && !a.managing) a.pick(null); }} />
<ul bind:this={row} class:chosen={!!a.picked && middle} class:grid={!middle} style:--s={`${size}px`} onpointerleave={() => { if (!a.picked) a.near = null; }}>
  {#each household as p, i (p.id)}{@const me = a.picked === p.id}<li class:me class:off={!!a.picked && !me} style:--x={`${me ? move[p.id] ?? 0 : 0}px`} style:--i={i}>
    <button type="button" aria-pressed={me} aria-label={p.lock ? `${p.name}, needs a PIN` : p.name} onpointerenter={e => { if (e.pointerType !== 'touch' && !a.picked) a.near = p.id; }} onfocus={() => { if (!a.picked) a.near = p.id; }} onclick={e => a.picked && !me || a.picked && middle ? a.pick(null) : press(p.id, e)}><span class="pic" data-you={me || undefined}><img src={p.face} alt="" draggable="false" />{#if p.lock}<i><Icon name="key" size={14} /></i>{/if}</span><strong>{p.name}</strong></button></li>{/each}
</ul>
<style>
  ul { list-style: none; margin: -16px calc(50% - 50vw); padding: 16px max(16px, var(--page)); display: flex; justify-content: safe center; gap: clamp(16px, 3vw, 32px); overflow-x: auto; scrollbar-width: none; } ul::-webkit-scrollbar { display: none; } .chosen { overflow: visible; }
  .grid { margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px 8px; overflow: visible; }
  li { flex: none; transition: transform var(--move), opacity var(--action-feedback), filter var(--move); } button { display: grid; justify-items: center; gap: 12px; padding: 0; width: 100%; border: 0; background: none; cursor: pointer; border-radius: 24px; } .pic { position: relative; display: block; width: var(--s); height: var(--s); transition: scale var(--move); } img { width: 100%; height: 100%; border-radius: 50%; display: block; box-shadow: 0 0 0 1px rgb(255 255 255 / .22), 0 14px 32px rgb(0 0 0 / .3); }
  strong { font: 750 15px/20px var(--font-sans); transition: opacity var(--action-feedback); text-shadow: 0 1px 8px rgb(0 0 0 / .5); } i { position: absolute; right: 0; bottom: 0; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: #1a1e28; transition: opacity var(--action-feedback); }
  @media (hover: hover) { ul:not(.chosen) button:hover .pic { scale: 1.08; } } button:active .pic { scale: .96; }
  .chosen .off { opacity: 0; filter: blur(10px); transform: scale(.8); pointer-events: none; } .chosen .me { transform: translateX(var(--x)); } .chosen .me .pic { scale: 1.12; } .chosen .me :is(strong, i) { opacity: 0; }
  .grid .off { opacity: .4; } .grid .me img { box-shadow: 0 0 0 3px #000, 0 0 0 5.5px #fff; }
</style>
