<!-- When in the day. Midnight at the top, brighter and longer means more. -->
<script lang="ts">
  import './widget.css';
  let { values, big, note, now }: { values: number[]; big: string; note?: string; now?: number } = $props(); let up = $state(false); $effect(() => { const t = setTimeout(() => up = true, 40); return () => clearTimeout(t); }); const most = $derived(Math.max(1, ...values)), peak = $derived(values.indexOf(Math.max(...values)));
</script>
<div class="piece"><div class="in" role="img" aria-label={`${big}${note ? `, ${note}` : ''}`}><div class="face">{#each values as v, i}<span style:rotate={`${i * 360 / values.length}deg`}><i class:peak={i === peak && v > 0} style:height={`${up ? (v ? 5 : 2) + v / most * 15 : 2}cqmin`} style:--i={i}></i></span>{/each}{#if now !== undefined}<b style:rotate={`${now * 15}deg`}></b>{/if}<div class="mid"><span class="big">{big}</span></div></div><div class="words"><span class="big">{big}</span>{#if note}<span class="note">{note}</span>{/if}</div></div></div>
<style>
  .in { height: 100%; display: flex; flex-direction: column; justify-content: space-between; gap: 8px; } .face { position: relative; width: min(100%, 100cqmin); max-height: 100%; aspect-ratio: 1; margin-inline: auto; container-type: size; flex: 0 1 auto; min-height: 0; } .face > span { position: absolute; left: 50%; top: 50%; } .face i { position: absolute; bottom: 29cqmin; left: 0; translate: -50% 0; width: 4.6cqmin; border-radius: 9px; background: rgb(255 255 255 / .5); transition: height var(--move); transition-delay: calc(var(--i) * var(--step) * .4); } .face .peak { background: #fff; } .mid { position: absolute; inset: 24%; display: grid; place-items: center; } .face .big { font-size: 17cqmin; }
  .face b { position: absolute; left: 50%; top: 50%; } .face b::after { content: ''; position: absolute; bottom: 24cqmin; left: -2.4cqmin; width: 4.8cqmin; aspect-ratio: 1; border-radius: 50%; background: #34ee91; }
  .words > .big { display: none; } .words { text-align: center; } @container (max-width: 199px) and (max-height: 199px) { .words { display: none; } }
</style>
