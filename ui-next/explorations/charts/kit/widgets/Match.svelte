<!-- Two faces that overlap by as much as you agree. -->
<script lang="ts">
  import './widget.css';
  let { a, b, value, big, note }: { a: string; b: string; value: number; big: string; note?: string } = $props(); let up = $state(false); $effect(() => { const t = setTimeout(() => up = true, 40); return () => clearTimeout(t); });
  const apart = $derived(up ? 50 + (1 - value) * 120 : 170);
</script>
<div class="piece"><div class="in" role="img" aria-label={`${big}${note ? `, ${note}` : ''}`}><div class="pair" style:--apart={apart}><img src={b} alt="" /><img src={a} alt="" /></div><div class="words"><span class="big">{big}</span>{#if note}<span class="note">{note}</span>{/if}</div></div></div>
<style>
  .in { height: 100%; display: flex; flex-direction: column; gap: 8px; justify-content: space-between; } .pair { --d: clamp(36px, 40cqmin, 96px); position: relative; flex: 1; min-height: 0; } img { position: absolute; top: 50%; left: 50%; width: var(--d); height: var(--d); margin: calc(var(--d) / -2); border-radius: 50%; box-shadow: 0 0 0 2.5px rgb(8 10 15 / .7), 0 0 0 3px rgb(255 255 255 / .3); transition: transform var(--move); } img:first-child { transform: translateX(calc(var(--d) * var(--apart) / 200)); } img:last-child { transform: translateX(calc(var(--d) * var(--apart) / -200)); } .words { text-align: center; }
  @container (max-height: 130px) and (min-width: 200px) { .in { flex-direction: row; align-items: center; } .pair { height: 100%; } .words { flex: 0 0 44%; text-align: start; align-content: center; } } @container (max-height: 130px) and (max-width: 199px) { .note { display: none; } }
</style>
