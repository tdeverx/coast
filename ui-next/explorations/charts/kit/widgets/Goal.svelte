<!-- One measure of how far. A ring when it is small, a filling picture when there is room. -->
<script lang="ts">
  import './widget.css';
  let { value, big, note, art, marks = 0 }: { value: number; big: string; note?: string; art?: string; marks?: number } = $props();
  let up = $state(false); $effect(() => { const t = setTimeout(() => up = true, 40); return () => clearTimeout(t); }); const v = $derived(up ? Math.max(0, Math.min(1, value)) : 0);
</script>
<div class="piece"><div class="in" role="img" aria-label={`${big}${note ? `, ${note}` : ''}, ${Math.round(value * 100)}%`}>
  <div class="hoop"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" /><circle class="done" cx="50" cy="50" r="44" pathLength="1" style:stroke-dasharray={`${v} 1`} style:opacity={v ? 1 : 0} /></svg>{#if art}<img src={art} alt="" />{:else}<span class="big">{big}</span>{/if}</div>
  <div class="fill">{#if art}<img src={art} alt="" /><img class="lit" src={art} alt="" style:clip-path={`inset(0 ${(1 - v) * 100}% 0 0 round 10px)`} />{:else}<i style:width={`${v * 100}%`}></i>{/if}{#each Array(Math.max(0, marks - 1)) as _, i}<b style:left={`${(i + 1) / marks * 100}%`}></b>{/each}</div>
  <div class="words"><span class="big">{big}</span>{#if note}<span class="note">{note}</span>{/if}</div></div></div>
<style>
  .in { height: 100%; display: flex; flex-direction: column; gap: 12px; } .hoop { display: none; } .fill { position: relative; flex: 1; min-height: 14px; border-radius: 10px; overflow: hidden; background: rgb(255 255 255 / .1); box-shadow: inset 0 0 0 1px rgb(255 255 255 / .12); } .fill:not(:has(img)) { flex: none; height: 14px; margin-block: auto 0; border-radius: 99px; } .fill i { position: absolute; inset-block: 0; left: 0; border-radius: inherit; background: #fff; transition: width var(--move); } .fill img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; filter: grayscale(1) brightness(.45); } .fill .lit { filter: none; transition: clip-path var(--move); } .fill b { position: absolute; inset-block: 0; width: 2px; margin-left: -1px; background: rgb(8 10 15 / .7); }
  svg { position: absolute; inset: 0; rotate: -90deg; fill: none; stroke: rgb(255 255 255 / .16); stroke-width: 8; } .done { stroke: #fff; stroke-linecap: round; transition: stroke-dasharray var(--move); } .hoop img { position: absolute; inset: 15%; width: 70%; height: 70%; border-radius: 50%; object-fit: cover; }
  @container (max-width: 180px) and (max-height: 180px) { .fill { display: none; } .hoop { display: grid; place-items: center; position: relative; aspect-ratio: 1; flex: 1; min-height: 0; margin-inline: auto; } .hoop:not(:has(img)) + .fill + .words .big { display: none; } .in { gap: 6px; } .words { text-align: center; } .words .big { font-size: 16px; } .note { display: none; } .hoop .big { font-size: 20px; } }
  @container (max-width: 180px) and (min-height: 181px) { .hoop { display: grid; place-items: center; position: relative; aspect-ratio: 1; width: 100%; } .fill { display: none; } .in { justify-content: space-between; } .hoop:not(:has(img)) .big { display: none; } }
</style>
