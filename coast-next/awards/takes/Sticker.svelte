<!-- 2. A die-cut sticker with foil in it. It is laid down from one corner to the other, and that corner lifts when it is pointed at. -->
<script lang="ts">
  import { Heads } from '../../../coastal';
  import { mark, smooth, type Drawn } from '../award';
  let { a, g, x, y, near, big }: Drawn = $props();
  /** From the middle to where it folds, along the line to the corner that lifts, in hundredths. */
  const turn = -Math.PI / 4.6, nx = Math.cos(turn), ny = Math.sin(turn);
  const fold = $derived(-70 + smooth(g, 0.05, 0.92) * 128 - near * (24 + x * 10 - y * 10));
  const half = (stuck: boolean) => { const s = stuck ? -1 : 1, px = 50 + nx * fold, py = 50 + ny * fold, tx = -ny * 260, ty = nx * 260, ox = nx * 260 * s, oy = ny * 260 * s; return `polygon(${[[px + tx, py + ty], [px - tx, py - ty], [px - tx + ox, py - ty + oy], [px + tx + ox, py + ty + oy]].map(([h, v]) => `${h}% ${v}%`).join(',')})`; };
  const flap = $derived(`matrix(${1 - 2 * nx * nx},${-2 * nx * ny},${-2 * nx * ny},${1 - 2 * ny * ny},0,0)`);
  const shine = $derived(`${50 + x * 45 + (1 - g) * 120}% ${50 + y * 45}%`);
</script>

{#snippet drawn(foil: boolean)}
  <span class="art" data-id={a.id} style:--shine={shine}>
    {#if a.logo}<span class="logo"><img src={a.logo} alt="" />{#if foil}<i style:mask-image="url({a.logo})"></i>{/if}</span><b class="low" class:foil>All 12 episodes</b>
    {:else if a.id === 'year'}<span class="mark"><img src={mark} alt="" />{#if foil}<i style:mask-image="url({mark})"></i>{/if}</span><b class="low" class:foil>One year</b>
    {:else if a.faces}<span class="heads"><Heads faces={a.faces} /></span><b class="low over" class:foil>Movie night</b>
    {:else}<b class="n" class:foil class:two={a.n > 9}>{a.n}</b><b class="low over" class:foil>{a.id === 'own' ? a.name : a.word}</b>{/if}
  </span>
{/snippet}

<span class="lies" class:big>
  <span class="cut" style:clip-path={half(true)}><span class="die">{@render drawn(true)}</span></span>
  {#if fold < 62}<span class="flap" style:transform="translate(calc(var(--u) * {2 * fold * nx}), calc(var(--u) * {2 * fold * ny})) {flap}"><span class="cut" style:clip-path={half(false)}><span class="back">{@render drawn(false)}</span></span></span>{/if}
</span>

<style>
  .lies, .cut, .die, .back, .flap, .art { position: absolute; inset: 0; }
  .lies { transform: rotate(-4deg); }
  .die { filter: url(#award-die-small); }
  .back { filter: url(#award-back-small); }
  .big .die { filter: url(#award-die); }
  .big .back { filter: url(#award-back); }
  .flap { filter: drop-shadow(0 calc(var(--u) * 1) calc(var(--u) * 2) rgb(0 0 0 / 0.55)); }
  .art { display: grid; place-content: center; justify-items: center; }
  .logo, .mark { position: relative; display: block; width: calc(var(--u) * 78); }
  .mark { width: calc(var(--u) * 60); margin-bottom: calc(var(--u) * -9); }
  img { display: block; width: 100%; }
  i { position: absolute; inset: 0; mask-size: 100% 100%; background: var(--holo); background-size: 260% 260%; background-position: var(--shine); mix-blend-mode: multiply; }
  .mark i { mix-blend-mode: screen; }
  .art { --holo: linear-gradient(115deg, #ff5f8f, #ffd166 14%, #7bf1a8 28%, #57c7ff 42%, #b18cff 56%, #ff5f8f 70%, #ffd166 84%, #7bf1a8); }
  b { font-family: var(--font); font-weight: 900; line-height: 0.8; letter-spacing: -0.06em; color: #10131c; }
  .foil { background: var(--holo); background-size: 260% 260%; background-position: var(--shine); -webkit-background-clip: text; background-clip: text; color: transparent; }
  .n { font-size: calc(var(--u) * 78); padding: 0 0.06em; }
  .two { font-size: calc(var(--u) * 62); }
  .low { padding: 0.2em 0.1em; font-size: calc(var(--u) * 9.5); letter-spacing: -0.03em; line-height: 1; }
  .low.foil { background: none; color: #10131c; }
  .over { font-size: calc(var(--u) * 12); }
  .heads { display: block; zoom: 1; transform: scale(calc(var(--k, 1))); }
  .art[data-id='party'] :global(.heads .heads) { --size-control: calc(var(--u) * 33); --size-icon: calc(var(--u) * 33); }
</style>
